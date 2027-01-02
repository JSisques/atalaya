import { inspect } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProviderUnavailableException } from "@/core/session/provider-unavailable.exception";
import { GithubSignInRequiredException } from "@/core/session/github-sign-in-required.exception";
import type { GithubTokenStore } from "@/core/session/github-token-store";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { GithubMoveFailedException } from "@/contexts/board/domain/exceptions/github-move-failed/github-move-failed.exception";
import { GithubMoveRejectedException } from "@/contexts/board/domain/exceptions/github-move-rejected/github-move-rejected.exception";
import { IssueGithubAdapter } from "./issue-github.adapter";

const TOKEN = "ghu_userToken";
const issue = {
  repositoryUrl: "https://github.example/acme/sample-app/pull/9",
  number: 7,
};

function setUp(
  accessToken: () => Promise<string> = () => Promise.resolve(TOKEN),
) {
  return new IssueGithubAdapter(
    { accessToken } as unknown as GithubTokenStore,
    {
      apiUrl: "https://api.github.example",
    } as ConstructorParameters<typeof IssueGithubAdapter>[1],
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
  adapter.move(issue, BoardColumnEnum.DONE).then(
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

    await expect(setUp().move(issue, column)).resolves.toEqual({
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
      setUp().move(issue, BoardColumnEnum.DONE),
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
