import { inspect } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { ProviderUnavailableException } from "@/core/session/provider-unavailable.exception";
import { GithubSignInRequiredException } from "@/core/session/github-sign-in-required.exception";
import type { GithubApp } from "@/core/github/github-app";
import type { GithubTokenStore } from "@/core/session/github-token-store";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { GithubMoveFailedException } from "@/contexts/board/domain/exceptions/github-move-failed/github-move-failed.exception";
import { GithubMoveRejectedException } from "@/contexts/board/domain/exceptions/github-move-rejected/github-move-rejected.exception";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import { GithubIssueRejectedException } from "@/contexts/board/domain/exceptions/github-issue-rejected/github-issue-rejected.exception";
import { GithubIssueUnconfirmedException } from "@/contexts/board/domain/exceptions/github-issue-unconfirmed/github-issue-unconfirmed.exception";
import { IssueGithubAdapter } from "./issue-github.adapter";

const TOKEN = "ghu_userToken";
const APP_TOKEN = "ghs_installationToken";
const issue = {
  repositoryUrl: "https://github.example/acme/sample-app/pull/9",
  number: 7,
};

function setUp(
  accessToken: () => Promise<string> = () => Promise.resolve(TOKEN),
  installationToken: () => Promise<string> = () => Promise.resolve(APP_TOKEN),
) {
  return new IssueGithubAdapter(
    { accessToken } as unknown as GithubTokenStore,
    { installationToken } as unknown as GithubApp,
    {
      apiUrl: "https://api.github.example",
    } as ConstructorParameters<typeof IssueGithubAdapter>[2],
  );
}

const answer = (status: number, body: unknown) => {
  const fetch = vi
    .fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockResolvedValue(
      new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
      }),
    );
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

const failure = (adapter = setUp()) =>
  adapter.move(issue, BoardColumnEnum.DONE, BoardAuthorEnum.OWNER).then(
    () => expect.fail("it did not fail"),
    (error: unknown) => error as Error,
  );

describe("IssueGithubAdapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    [BoardColumnEnum.BACKLOG, "Backlog", 2],
    [BoardColumnEnum.IN_PROGRESS, "In progress", 4],
    [BoardColumnEnum.IN_REVIEW, "In review", 8],
    [BoardColumnEnum.DONE, "Done", 5],
  ])("writes %s as the status %s", async (column, name, id) => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetch = answer(200, {
      status: { id, name },
      closed_at: null,
      state_reason: "reopened",
    });

    await expect(
      setUp().move(issue, column, BoardAuthorEnum.OWNER),
    ).resolves.toEqual({
      statusId: String(id),
      statusName: name,
      closedAt: null,
      closeReason: null,
    });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(
      "https://api.github.example/repos/acme/sample-app/issues/7",
    );
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({ status: name });
    expect(init.headers).toMatchObject({
      accept: "application/vnd.github+json",
      authorization: `Bearer ${TOKEN}`,
      "user-agent": "atalaya",
      "x-github-api-version": "2022-11-28",
    });
    expect(timeout).toHaveBeenCalledWith(5000);
  });

  it.each([
    ["completed", BoardCloseReasonEnum.COMPLETED],
    ["not_planned", BoardCloseReasonEnum.NOT_PLANNED],
    ["duplicate", BoardCloseReasonEnum.DUPLICATE],
    [null, null],
  ])("reads a closed issue with reason %s", async (reason, closeReason) => {
    answer(200, {
      status: { id: 5, name: "Done" },
      closed_at: "2026-01-02T03:04:05Z",
      state_reason: reason,
    });

    await expect(
      setUp().move(issue, BoardColumnEnum.DONE, BoardAuthorEnum.OWNER),
    ).resolves.toMatchObject({
      closedAt: new Date("2026-01-02T03:04:05Z"),
      closeReason,
    });
  });

  it.each([
    ["no status", 200, { status: null }],
    ["another status", 200, { status: { id: 3, name: "Todo" } }],
    ["a 403", 403, {}],
    ["a 404", 404, {}],
    ["a 422", 422, {}],
  ])("says that GitHub rejected the move after %s", async (_, status, body) => {
    answer(status, body);

    await expect(failure()).resolves.toBeInstanceOf(
      GithubMoveRejectedException,
    );
  });

  it.each([
    ["a 429", 429, {}],
    ["a 500", 500, {}],
    ["a body that is not JSON", 200, `${TOKEN} oops`],
    ["another shape", 200, { status: { id: "5" } }],
  ])(
    "says that the move failed after %s, with no token",
    async (_, status, body) => {
      answer(status, body);

      const error = await failure();

      expect(error).toBeInstanceOf(GithubMoveFailedException);
      expect(error.cause).toBeDefined();
      expect(inspect(error, { depth: 10 })).not.toContain(TOKEN);
    },
  );

  it("says that the move failed when GitHub does not answer", async () => {
    const cause = new DOMException("The operation timed out", "TimeoutError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cause));

    const error = await failure();

    expect(error).toBeInstanceOf(GithubMoveFailedException);
    expect(error.cause).toBe(cause);
  });

  it("asks to sign in again when GitHub refuses the token", async () => {
    answer(401, {});

    await expect(failure()).resolves.toBeInstanceOf(
      GithubSignInRequiredException,
    );
  });

  it("sends nothing without a token", async () => {
    const fetch = answer(200, {});
    const required = new GithubSignInRequiredException();

    await expect(failure(setUp(() => Promise.reject(required)))).resolves.toBe(
      required,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says that the move failed when the refresh gets no answer", async () => {
    const fetch = answer(200, {});
    const cause = new ProviderUnavailableException(new Error("down"));

    const error = await failure(setUp(() => Promise.reject(cause)));

    expect(error).toBeInstanceOf(GithubMoveFailedException);
    expect(error.cause).toBe(cause);
    expect(fetch).not.toHaveBeenCalled();
  });
});

const SECRET = "a text that only the user typed";
const draft = {
  type: BoardIssueTypeEnum.FEATURE,
  title: SECRET,
  description: SECRET,
};
const createdBody = {
  number: 7,
  title: "sample",
  html_url: "https://github.example/acme/sample-app/issues/7",
  created_at: "2026-01-02T03:04:05Z",
  status: { id: 3, name: "Todo" },
};
const detailBody = {
  data: {
    repository: {
      issue: {
        title: "sample",
        body: null,
        author: { login: "someone" },
        comments: {
          totalCount: 120,
          nodes: [
            {
              id: "IC_1",
              body: "a note",
              createdAt: "2026-01-02T03:04:05Z",
              author: null,
            },
          ],
        },
      },
    },
  },
};

const OPERATIONS = {
  create: (adapter: IssueGithubAdapter, author = BoardAuthorEnum.OWNER) =>
    adapter.create("https://github.example/acme/sample-app", draft, author),
  comment: (adapter: IssueGithubAdapter, author = BoardAuthorEnum.OWNER) =>
    adapter.comment(issue, SECRET, author),
  edit: (adapter: IssueGithubAdapter, author = BoardAuthorEnum.OWNER) =>
    adapter.edit(issue, { title: SECRET }, author),
  detail: (adapter: IssueGithubAdapter) => adapter.findDetail(issue),
};
const API = "https://api.github.example";
const call = (fetch: ReturnType<typeof answer>) => {
  const [url, init] = fetch.mock.calls[0]!;
  return {
    url,
    method: init.method,
    body: JSON.parse(init.body as string) as unknown,
    authorization: new Headers(init.headers).get("authorization"),
  };
};
const errorOf = (operation: Promise<unknown>) =>
  operation.then(
    () => expect.fail("it did not fail"),
    (error: unknown) => error as Error,
  );

describe("IssueGithubAdapter on issues", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    [BoardIssueTypeEnum.FEATURE, "enhancement"],
    [BoardIssueTypeEnum.BUG, "bug"],
  ])("creates a %s with its label", async (type, label) => {
    const fetch = answer(201, createdBody);

    await expect(
      setUp().create(
        "https://github.example/acme/sample-app",
        { ...draft, type },
        BoardAuthorEnum.OWNER,
      ),
    ).resolves.toEqual({
      number: 7,
      title: "sample",
      url: createdBody.html_url,
      openedAt: new Date(createdBody.created_at),
      statusId: "3",
      statusName: "Todo",
    });

    expect(call(fetch)).toEqual({
      url: `${API}/repos/acme/sample-app/issues`,
      method: "POST",
      body: { title: SECRET, body: SECRET, labels: [label] },
      authorization: `Bearer ${TOKEN}`,
    });
  });

  it("reads an issue with no status", async () => {
    answer(201, { ...createdBody, status: null });

    await expect(OPERATIONS.create(setUp())).resolves.toMatchObject({
      statusId: null,
      statusName: null,
    });
  });

  it("comments an issue", async () => {
    const fetch = answer(201, { id: 1 });

    await OPERATIONS.comment(setUp());

    expect(call(fetch)).toMatchObject({
      url: `${API}/repos/acme/sample-app/issues/7/comments`,
      method: "POST",
      body: { body: SECRET },
    });
  });

  it.each([
    [{ title: "a" }, { title: "a" }],
    [{ description: "" }, { body: "" }],
    [
      { title: "a", description: "b" },
      { title: "a", body: "b" },
    ],
  ])("edits with only %o", async (changes, body) => {
    const fetch = answer(200, { title: "a" });

    await expect(
      setUp().edit(issue, changes, BoardAuthorEnum.OWNER),
    ).resolves.toEqual({
      title: "a",
    });

    expect(call(fetch)).toMatchObject({
      url: `${API}/repos/acme/sample-app/issues/7`,
      method: "PATCH",
      body,
    });
  });

  it("reads the detail with one query with variables", async () => {
    const fetch = answer(200, detailBody);

    await expect(OPERATIONS.detail(setUp())).resolves.toEqual({
      title: "sample",
      description: "",
      author: "someone",
      comments: [
        {
          id: "IC_1",
          author: null,
          body: "a note",
          createdAt: new Date("2026-01-02T03:04:05Z"),
        },
      ],
      commentCount: 120,
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(call(fetch)).toMatchObject({
      url: `${API}/graphql`,
      method: "POST",
      body: {
        query: expect.stringContaining("comments(last: 100)"),
        variables: { owner: "acme", repo: "sample-app", number: 7 },
      },
    });
  });

  it.each([
    ["errors", { errors: [{ message: SECRET }] }],
    ["errors and part of the data", { ...detailBody, errors: [{}] }],
    ["a null issue", { data: { repository: { issue: null } } }],
    ["a null repository", { data: { repository: null } }],
  ])("says that GitHub rejected a detail with %s", async (_, body) => {
    answer(200, body);

    await expect(errorOf(OPERATIONS.detail(setUp()))).resolves.toBeInstanceOf(
      GithubIssueRejectedException,
    );
  });

  // The class of each answer, for create, comment, edit and detail.
  const rejected = GithubIssueRejectedException;
  const failed = GithubIssueFailedException;
  const unconfirmed = GithubIssueUnconfirmedException;
  const signIn = GithubSignInRequiredException;
  it.each([
    ["a 401", 401, {}, signIn, signIn],
    ["a 403", 403, {}, rejected, rejected],
    ["a 422", 422, { message: SECRET }, rejected, rejected],
    ["a 429", 429, {}, failed, failed],
    ["a 500", 500, {}, unconfirmed, failed],
    ["a body that is not JSON", 201, `${SECRET} oops`, unconfirmed, failed],
    ["another shape", 200, [], unconfirmed, failed],
  ])("fails after %s", async (_, status, body, onPost, onOther) => {
    for (const [name, operation] of Object.entries(OPERATIONS)) {
      answer(status, body);

      const error = await errorOf(operation(setUp()));

      expect(error, name).toBeInstanceOf(
        name === "create" || name === "comment" ? onPost : onOther,
      );
      const inspected = inspect(error, { depth: 10 });
      expect(inspected).not.toContain(SECRET);
      expect(inspected).not.toContain(TOKEN);
    }
  });

  it("does not confirm a POST with no answer, and sends it once", async () => {
    const fetch = vi.fn().mockRejectedValue(new Error("timeout"));
    vi.stubGlobal("fetch", fetch);

    await expect(errorOf(OPERATIONS.create(setUp()))).resolves.toBeInstanceOf(
      unconfirmed,
    );
    await expect(errorOf(OPERATIONS.comment(setUp()))).resolves.toBeInstanceOf(
      unconfirmed,
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    await expect(errorOf(OPERATIONS.edit(setUp()))).resolves.toBeInstanceOf(
      failed,
    );
    await expect(errorOf(OPERATIONS.detail(setUp()))).resolves.toBeInstanceOf(
      failed,
    );
  });

  it("says that it failed, and sends nothing, when the refresh gets no answer", async () => {
    const fetch = answer(201, createdBody);
    const adapter = setUp(() =>
      Promise.reject(new ProviderUnavailableException(new Error("down"))),
    );

    for (const operation of Object.values(OPERATIONS)) {
      await expect(errorOf(operation(adapter))).resolves.toBeInstanceOf(failed);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("IssueGithubAdapter as the App", () => {
  const WRITES = {
    move: (adapter: IssueGithubAdapter) =>
      adapter.move(issue, BoardColumnEnum.DONE, BoardAuthorEnum.APP),
    create: (adapter: IssueGithubAdapter) =>
      OPERATIONS.create(adapter, BoardAuthorEnum.APP),
    comment: (adapter: IssueGithubAdapter) =>
      OPERATIONS.comment(adapter, BoardAuthorEnum.APP),
    edit: (adapter: IssueGithubAdapter) =>
      OPERATIONS.edit(adapter, BoardAuthorEnum.APP),
  };
  const noOwner = () => Promise.reject(new GithubSignInRequiredException());

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["move", { status: { id: 5, name: "Done" } }],
    ["create", createdBody],
    ["comment", { id: 1 }],
    ["edit", { title: "a" }],
  ] as const)(
    "writes a %s with its token, and no session of the owner",
    async (name, body) => {
      const fetch = answer(200, body);

      await WRITES[name](setUp(noOwner));

      expect(call(fetch).authorization).toBe(`Bearer ${APP_TOKEN}`);
    },
  );

  it("fails after a 401, with no sign in to ask for", async () => {
    for (const [name, write] of Object.entries(WRITES)) {
      answer(401, {});

      const error = await errorOf(write(setUp()));

      expect(error, name).toBeInstanceOf(
        name === "move"
          ? GithubMoveFailedException
          : GithubIssueFailedException,
      );
      expect(inspect(error, { depth: 10 })).not.toContain(APP_TOKEN);
    }
  });

  it("fails, and sends nothing, without a token", async () => {
    const fetch = answer(200, {});
    const cause = new Error("the App has no installation");
    const adapter = setUp(undefined, () => Promise.reject(cause));

    for (const [name, write] of Object.entries(WRITES)) {
      const error = await errorOf(write(adapter));

      expect(error, name).toBeInstanceOf(
        name === "move"
          ? GithubMoveFailedException
          : GithubIssueFailedException,
      );
      expect(error.cause).toBe(cause);
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});
