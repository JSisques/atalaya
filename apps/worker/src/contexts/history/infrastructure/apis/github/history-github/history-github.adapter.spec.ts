import { generateKeyPairSync } from "node:crypto";
import { inspect } from "node:util";
import { jwtVerify } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IImportCollection } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";
import { GithubAppNotConnectedException } from "@/contexts/history/domain/exceptions/github-app-not-connected/github-app-not-connected.exception";
import { GithubRateLimitedException } from "@/contexts/history/domain/exceptions/github-rate-limited/github-rate-limited.exception";
import { GithubUnavailableException } from "@/contexts/history/domain/exceptions/github-unavailable/github-unavailable.exception";
import { HistoryGithubAdapter } from "./history-github.adapter";

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const TOKEN = "ghs_installationToken";
const NOW = new Date("2026-01-01T00:00:00.000Z");
const HOUR = 3_600_000;
const T1 = "2025-01-01T10:00:00.000Z";
const T2 = "2025-01-02T10:00:00.000Z";
const T3 = "2025-01-03T10:00:00.000Z";

const json = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers,
  });
const data = (value: unknown, headers?: Record<string, string>) =>
  json({ data: value }, 200, headers);
const pageInfo = (endCursor: string | null = null) => ({
  hasNextPage: endCursor !== null,
  endCursor: endCursor ?? "end",
});
const connection = (nodes: unknown[], endCursor?: string) => ({
  pageInfo: pageInfo(endCursor),
  nodes,
});

interface IRequest {
  query: string;
  variables: { id: string; cursor: string | null };
}
interface IAnswers {
  installations?: () => Response;
  token?: () => Response;
  repository?: () => Response;
  statuses?: () => Response;
  graphql?: (request: IRequest) => Response;
}

const emptyReleases = () => data({ node: { releases: connection([]) } });

/** What GitHub answers to each request; each test changes what it needs. */
function github({
  installations = () => json([{ id: 7, suspended_at: null }]),
  token = () =>
    json(
      {
        token: TOKEN,
        expires_at: new Date(Date.now() + HOUR).toISOString(),
      },
      201,
    ),
  repository = () => json({ node_id: "R_node" }),
  graphql = emptyReleases,
  statuses = () =>
    json([
      { id: 0, name: "Backlog", category: "backlog" },
      { id: 2, name: "In progress", category: "started" },
    ]),
}: IAnswers = {}) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    (url, init) => {
      const { pathname } = new URL(url);
      return Promise.resolve(
        pathname === "/app/installations"
          ? installations()
          : pathname === "/app/installations/7/access_tokens"
            ? token()
            : pathname === "/graphql"
              ? graphql(JSON.parse(init.body as string) as IRequest)
              : pathname.endsWith("/planning-statuses")
                ? statuses()
                : repository(),
      );
    },
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const paths = (fetch: ReturnType<typeof github>) =>
  fetch.mock.calls.map(([url]) => new URL(url).pathname);

let adapter: HistoryGithubAdapter;
const read = (
  collection: IImportCollection = "releases",
  cursor: string | null = null,
) => adapter.readPage({ repositoryId: "42", collection, cursor });

const failure = () =>
  read().then(
    () => expect.fail("it did not fail"),
    (error: unknown) => error as Error,
  );

const user = (login: string, __typename = "User") => ({ __typename, login });
const ref = (__typename: "Issue" | "PullRequest", number: number) => ({
  __typename,
  number,
  repository: { databaseId: 42 },
});
const subject = (type: string, id: string, repositoryId = "42") => ({
  repositoryId,
  type,
  id,
});
const event = (__typename: string, rest: object = {}, createdAt = T2) => ({
  __typename,
  createdAt,
  actor: user("ana"),
  ...rest,
});
const issue = (
  items: unknown[] = [],
  rest: object = {},
  endCursor?: string,
) => ({
  id: "I_1",
  number: 5,
  title: "Now",
  url: "https://github.example/acme/app/issues/5",
  createdAt: T1,
  author: user("ana"),
  timelineItems: connection(items, endCursor),
  status: null,
  ...rest,
});
const pullRequest = (items: unknown[] = [], rest: object = {}) => ({
  ...issue(items),
  id: "PR_1",
  number: 9,
  url: "https://github.example/acme/app/pull/9",
  isDraft: false,
  baseRefName: "main",
  headRefName: "feat/x",
  mergedAt: null,
  mergedBy: null,
  mergeCommit: null,
  additions: 3,
  deletions: 1,
  ...rest,
});

async function issueFacts(items: unknown[] = [], rest: object = {}) {
  github({
    graphql: () => data({ node: { issues: connection([issue(items, rest)]) } }),
  });
  return (await read("issues")).facts;
}
async function pullRequestFacts(items: unknown[] = [], rest: object = {}) {
  github({
    graphql: () =>
      data({
        node: { pullRequests: connection([pullRequest(items, rest)]) },
      }),
  });
  return (await read("pull-requests")).facts;
}

const fact = (
  kind: string,
  details: object,
  happenedAt = T2,
  of = subject("issue", "5"),
) => ({
  kind,
  details,
  subject: of,
  happenedAt,
  actor: { login: "ana", type: "user" },
});

const statusFact = (
  status: { id: string; name: string } | null = null,
  number = "5",
) => ({
  kind: "status-changed",
  details: { status, inferred: true },
  subject: subject("issue", number),
  happenedAt: NOW.toISOString(),
  actor: null,
});

describe("HistoryGithubAdapter", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    adapter = new HistoryGithubAdapter({
      appId: "123",
      privateKey,
      apiUrl: "https://github.example",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("requests", () => {
    it("asks for a token as the App, then the node of the repository", async () => {
      const fetch = github();

      expect(await read("releases", "abc")).toEqual({
        facts: [],
        nextCursor: null,
      });

      expect(paths(fetch)).toEqual([
        "/app/installations",
        "/app/installations/7/access_tokens",
        "/repositories/42",
        "/graphql",
      ]);
      const headers = (call: number) =>
        fetch.mock.calls[call]![1].headers as Record<string, string>;
      const jwt = headers(0)["authorization"]!.replace("Bearer ", "");
      await expect(
        jwtVerify(jwt, publicKey, { issuer: "123" }),
      ).resolves.toBeDefined();
      expect(headers(3)["authorization"]).toBe(`Bearer ${TOKEN}`);
      expect(JSON.parse(fetch.mock.calls[3]![1].body as string)).toMatchObject({
        variables: { id: "R_node", cursor: "abc" },
      });
    });

    it("reuses the token and the node until 5 minutes before it expires", async () => {
      const fetch = github();
      await read();
      vi.setSystemTime(NOW.getTime() + HOUR - 5 * 60_000 - 1);
      fetch.mockClear();

      await read();
      expect(paths(fetch)).toEqual(["/graphql"]);

      vi.setSystemTime(NOW.getTime() + HOUR - 5 * 60_000);
      fetch.mockClear();

      await read();
      expect(paths(fetch)).toEqual([
        "/app/installations",
        "/app/installations/7/access_tokens",
        "/graphql",
      ]);
    });

    it("asks for another token once GitHub rejects the one it has", async () => {
      let rejects = false;
      const fetch = github({
        graphql: () => (rejects ? json({}, 401) : emptyReleases()),
      });
      await read();
      rejects = true;
      await expect(read()).rejects.toThrow(GithubAppNotConnectedException);
      rejects = false;
      fetch.mockClear();

      await read();

      expect(paths(fetch)).toContain("/app/installations/7/access_tokens");
    });

    it("returns the cursor of the next page", async () => {
      github({
        graphql: () => data({ node: { releases: connection([], "next") } }),
      });

      expect((await read()).nextCursor).toBe("next");
    });
  });

  describe("issues", () => {
    it("gives the opening, with the title that it had then", async () => {
      const facts = await issueFacts([
        event("RenamedTitleEvent", {
          previousTitle: "Before",
          currentTitle: "Now",
        }),
      ]);

      expect(facts).toEqual([
        fact(
          "issue-opened",
          {
            title: "Before",
            url: "https://github.example/acme/app/issues/5",
          },
          T1,
        ),
        fact("renamed", { from: "Before", to: "Now" }),
        statusFact(),
      ]);
    });

    it.each([
      ["a user", user("ana"), { login: "ana", type: "user" }],
      ["a bot", user("renovate", "Bot"), { login: "renovate", type: "bot" }],
      [
        "a bot with suffix",
        user("ci[bot]", "Bot"),
        { login: "ci", type: "bot" },
      ],
      [
        "another",
        user("acme", "Organization"),
        { login: "acme", type: "other" },
      ],
      ["a deleted account", null, null],
    ])("reads the actor of %s", async (_, author, actor) => {
      const [opened] = await issueFacts([], { author });

      expect(opened!.actor).toEqual(actor);
    });

    it.each([
      ["a reopening", event("ReopenedEvent"), fact("reopened", {})],
      [
        "a label",
        event("LabeledEvent", { label: { id: "LA_1", name: "bug" } }),
        fact("labeled", { id: "LA_1", name: "bug" }),
      ],
      [
        "a removed label",
        event("UnlabeledEvent", { label: { id: "LA_1", name: "bug" } }),
        fact("unlabeled", { id: "LA_1", name: "bug" }),
      ],
      [
        "an assignment",
        event("AssignedEvent", { assignee: { login: "bo[bot]" } }),
        fact("assigned", { login: "bo" }),
      ],
      [
        "an unassignment",
        event("UnassignedEvent", { assignee: { login: "bo" } }),
        fact("unassigned", { login: "bo" }),
      ],
      [
        "a milestone",
        event("MilestonedEvent", { milestoneTitle: "v1" }),
        fact("milestoned", { title: "v1" }),
      ],
      [
        "a removed milestone",
        event("DemilestonedEvent", { milestoneTitle: "v1" }),
        fact("demilestoned", { title: "v1" }),
      ],
      [
        "a parent",
        event("ParentIssueAddedEvent", { parent: ref("Issue", 2) }),
        fact("parent-added", { parent: subject("issue", "2") }),
      ],
      [
        "a removed parent",
        event("ParentIssueRemovedEvent", { parent: ref("Issue", 2) }),
        fact("parent-removed", { parent: subject("issue", "2") }),
      ],
      [
        "a blocker of another repository",
        event("BlockedByAddedEvent", {
          blockingIssue: {
            ...ref("Issue", 3),
            repository: { databaseId: 99 },
          },
        }),
        fact("blocker-added", { blocker: subject("issue", "3", "99") }),
      ],
      [
        "a removed blocker",
        event("BlockedByRemovedEvent", { blockingIssue: ref("Issue", 3) }),
        fact("blocker-removed", { blocker: subject("issue", "3") }),
      ],
      [
        "a reference",
        event("CrossReferencedEvent", {
          source: ref("PullRequest", 9),
          willCloseTarget: true,
        }),
        fact("referenced", {
          source: subject("pull-request", "9"),
          closes: true,
        }),
      ],
      [
        "a link",
        event("ConnectedEvent", {
          source: ref("Issue", 5),
          subject: ref("PullRequest", 9),
        }),
        fact("linked", { source: subject("pull-request", "9") }),
      ],
      [
        "a link given the other way round",
        event("ConnectedEvent", {
          source: ref("PullRequest", 9),
          subject: ref("Issue", 5),
        }),
        fact("linked", { source: subject("pull-request", "9") }),
      ],
      [
        "a removed link",
        event("DisconnectedEvent", {
          source: ref("Issue", 5),
          subject: ref("PullRequest", 9),
        }),
        fact("unlinked", { source: subject("pull-request", "9") }),
      ],
    ])("gives %s", async (_, item, expected) => {
      expect((await issueFacts([item])).slice(1)).toEqual([
        expected,
        statusFact(),
      ]);
    });

    it.each([
      event("ParentIssueAddedEvent", { parent: null }),
      event("ParentIssueRemovedEvent", { parent: null }),
      event("BlockedByAddedEvent", { blockingIssue: null }),
      event("BlockedByRemovedEvent", { blockingIssue: null }),
      event("AssignedEvent", { assignee: null }),
      event("UnassignedEvent", { assignee: null }),
    ])("skips $__typename without its other side", async (item) => {
      expect(await issueFacts([item])).toHaveLength(2);
    });

    it.each([
      ["COMPLETED", "completed"],
      ["NOT_PLANNED", "not-planned"],
      ["DUPLICATE", "duplicate"],
      [null, null],
    ])("gives a closing as %s", async (stateReason, reason) => {
      const facts = await issueFacts([
        event("ClosedEvent", { stateReason, closer: null }),
      ]);

      expect(facts[1]).toEqual(fact("closed", { reason, by: null }));
    });

    it.each([
      ["a pull request", ref("PullRequest", 9), subject("pull-request", "9")],
      [
        "a commit",
        { __typename: "Commit", oid: "abc", repository: { databaseId: 42 } },
        subject("commit", "abc"),
      ],
      ["a project", { __typename: "ProjectV2" }, null],
    ])("says what closed it: %s", async (_, closer, by) => {
      const facts = await issueFacts([
        event("ClosedEvent", { stateReason: "COMPLETED", closer }),
      ]);

      expect(facts[1]!.details).toEqual({ reason: "completed", by });
    });

    it("reads the rest of a long timeline in the same page", async () => {
      const cursors: unknown[] = [];
      github({
        graphql: ({ variables }) => {
          cursors.push([variables.id, variables.cursor]);
          if (variables.id === "R_node") {
            return data({
              node: {
                issues: connection(
                  [issue([event("ReopenedEvent")], {}, "t1")],
                  "p1",
                ),
              },
            });
          }
          const last = variables.cursor === "t2";
          return data({
            node: {
              timelineItems: connection(
                [
                  event(
                    "RenamedTitleEvent",
                    { previousTitle: "Old", currentTitle: "Now" },
                    last ? T3 : T2,
                  ),
                ],
                last ? undefined : "t2",
              ),
            },
          });
        },
      });

      const { facts, nextCursor } = await read("issues");

      expect(nextCursor).toBe("p1");
      expect(cursors).toEqual([
        ["R_node", null],
        ["I_1", "t1"],
        ["I_1", "t2"],
      ]);
      expect(facts.map(({ kind }) => kind)).toEqual([
        "issue-opened",
        "reopened",
        "renamed",
        "renamed",
        "status-changed",
      ]);
      expect(facts[0]!.details).toMatchObject({ title: "Old" });
    });
  });

  describe("statuses", () => {
    const withStatus = (number: number, name: string | null) =>
      issue([], { number, status: name && { name } });
    const page = (...issues: unknown[]) => ({
      graphql: () => data({ node: { issues: connection(issues) } }),
    });
    const statusesOf = async () =>
      (await read("issues")).facts.filter(
        ({ kind }) => kind === "status-changed",
      );

    it("gives the status of each issue, with the id of REST", async () => {
      const fetch = github(
        page(
          withStatus(5, "In progress"),
          withStatus(6, "Backlog"),
          withStatus(7, null),
        ),
      );

      expect(await statusesOf()).toEqual([
        statusFact({ id: "2", name: "In progress" }),
        statusFact({ id: "0", name: "Backlog" }, "6"),
        statusFact(null, "7"),
      ]);
      expect(
        paths(fetch).filter((path) => path.endsWith("/planning-statuses")),
      ).toEqual(["/repositories/42/planning-statuses"]);
      const { query } = JSON.parse(
        fetch.mock.calls.find(([url]) => url.endsWith("/graphql"))![1]
          .body as string,
      ) as IRequest;
      expect(query).toContain("status { name }");
    });

    it("asks for the list again for each page", async () => {
      const fetch = github(page(withStatus(5, "Backlog")));
      await read("issues");
      fetch.mockClear();

      await read("issues");

      expect(paths(fetch)).toContain("/repositories/42/planning-statuses");
    });

    it("does not ask for the list when no issue has a status", async () => {
      const fetch = github(page(withStatus(5, null)));

      expect(await statusesOf()).toEqual([statusFact()]);
      expect(paths(fetch)).not.toContain("/repositories/42/planning-statuses");
    });

    it("is dated before the page is asked for", async () => {
      github({
        graphql: () => {
          vi.setSystemTime(NOW.getTime() + 5_000);
          return data({ node: { issues: connection([issue()]) } });
        },
      });

      expect(await statusesOf()).toEqual([statusFact()]);
    });

    it("is unavailable when the status is not in the list", async () => {
      github(page(withStatus(5, "Unknown")));

      await expect(read("issues")).rejects.toThrow(GithubUnavailableException);
    });

    it("gives none for a pull request", async () => {
      const facts = await pullRequestFacts([], { status: { name: "Backlog" } });

      expect(facts.map(({ kind }) => kind)).toEqual(["pull-request-opened"]);
    });
  });

  describe("pull requests", () => {
    const of = subject("pull-request", "9");
    const ready = event("ReadyForReviewEvent");
    const converted = event("ConvertToDraftEvent");

    it("gives the opening with its branches", async () => {
      expect(await pullRequestFacts()).toEqual([
        fact(
          "pull-request-opened",
          {
            title: "Now",
            url: "https://github.example/acme/app/pull/9",
            draft: false,
            baseBranch: "main",
            headBranch: "feat/x",
          },
          T1,
          of,
        ),
      ]);
    });

    it.each([
      ["was ready for review first", [ready, converted], false, true],
      ["was converted to draft first", [converted, ready], true, false],
      ["has no draft event and is a draft", [], true, true],
      ["has no draft event and is not", [], false, false],
    ])("knows the draft of one that %s", async (_, items, isDraft, draft) => {
      const [opened] = await pullRequestFacts(items, { isDraft });

      expect(opened!.details).toMatchObject({ draft });
    });

    it("gives the draft changes", async () => {
      const facts = await pullRequestFacts([ready, converted]);

      expect(facts.slice(1)).toEqual([
        fact("ready-for-review", {}, T2, of),
        fact("converted-to-draft", {}, T2, of),
      ]);
    });

    it("gives a merge instead of its closing, and keeps the earlier ones", async () => {
      const closed = (at: string) =>
        event("ClosedEvent", { stateReason: null, closer: null }, at);

      const facts = await pullRequestFacts(
        [closed(T1), closed(T2), closed(T3)],
        {
          mergedAt: T2,
          mergedBy: user("ana"),
          mergeCommit: { oid: "abc" },
        },
      );

      expect(facts.slice(1)).toEqual([
        fact("closed", { reason: null, by: null }, T1, of),
        fact("merged", { sha: "abc", additions: 3, deletions: 1 }, T2, of),
      ]);
    });

    it("gives a link from the other side", async () => {
      const facts = await pullRequestFacts([
        event("ConnectedEvent", {
          source: ref("PullRequest", 9),
          subject: ref("Issue", 5),
        }),
      ]);

      expect(facts[1]).toEqual(
        fact("linked", { source: subject("issue", "5") }, T2, of),
      );
    });

    it("asks only for the events that a pull request has", async () => {
      const fetch = github({
        graphql: () => data({ node: { pullRequests: connection([]) } }),
      });
      await read("pull-requests");

      const { query } = JSON.parse(
        fetch.mock.calls.at(-1)![1].body as string,
      ) as IRequest;
      expect(query).toContain("READY_FOR_REVIEW_EVENT");
      expect(query).not.toMatch(/PARENT_ISSUE|BLOCKED_BY/);
    });
  });

  describe("commits", () => {
    const commit = (rest: object) => ({
      oid: "abc",
      committedDate: "2025-01-01T12:00:00+02:00",
      additions: 3,
      deletions: 1,
      parents: { totalCount: 2 },
      author: { name: "Ana", user: user("ana") },
      ...rest,
    });

    it("gives the commits of the default branch", async () => {
      github({
        graphql: () =>
          data({
            node: {
              defaultBranchRef: {
                target: {
                  history: connection(
                    [
                      commit({}),
                      commit({
                        oid: "def",
                        author: { name: null, user: null },
                      }),
                    ],
                    "c1",
                  ),
                },
              },
            },
          }),
      });

      const { facts, nextCursor } = await read("commits");

      expect(nextCursor).toBe("c1");
      const first = fact(
        "committed",
        { authorName: "Ana", parents: 2, additions: 3, deletions: 1 },
        T1,
        subject("commit", "abc"),
      );
      expect(facts).toEqual([
        first,
        {
          ...first,
          subject: subject("commit", "def"),
          details: { ...first.details, authorName: null },
          actor: null,
        },
      ]);
    });

    it("gives nothing for an empty repository", async () => {
      github({ graphql: () => data({ node: { defaultBranchRef: null } }) });

      expect(await read("commits")).toEqual({ facts: [], nextCursor: null });
    });
  });

  it("gives the published releases, without the drafts", async () => {
    const release = (rest: object) => ({
      databaseId: 11,
      isDraft: false,
      isPrerelease: true,
      name: null,
      tagName: "v1",
      url: "https://github.example/acme/app/releases/v1",
      publishedAt: T2,
      author: user("ana"),
      ...rest,
    });
    github({
      graphql: () =>
        data({
          node: {
            releases: connection([
              release({}),
              release({ databaseId: 12, isDraft: true, publishedAt: null }),
            ]),
          },
        }),
    });

    expect((await read("releases")).facts).toEqual([
      fact(
        "release-published",
        {
          tag: "v1",
          name: null,
          prerelease: true,
          url: "https://github.example/acme/app/releases/v1",
        },
        T2,
        subject("release", "11"),
      ),
    ]);
  });

  it("gives the tags that have a date", async () => {
    const refs = [
      {
        name: "annotated",
        target: {
          oid: "t1",
          tagger: { date: "2025-01-01T12:00:00+02:00", user: user("ana") },
          target: { committedDate: T3 },
        },
      },
      {
        name: "no-tagger",
        target: { oid: "t2", tagger: null, target: { committedDate: T2 } },
      },
      { name: "lightweight", target: { oid: "c1", committedDate: T3 } },
      { name: "of-a-tree", target: { oid: "tree" } },
    ];
    github({
      graphql: () => data({ node: { refs: connection(refs) } }),
    });

    const tag = (name: string, sha: string, happenedAt: string) => ({
      kind: "tag-created",
      details: { sha },
      subject: subject("tag", name),
      happenedAt,
      actor: null,
    });
    expect((await read("tags")).facts).toEqual([
      { ...tag("annotated", "t1", T1), actor: { login: "ana", type: "user" } },
      tag("no-tagger", "t2", T2),
      tag("lightweight", "c1", T3),
    ]);
  });

  describe("rate limits", () => {
    const reset = NOW.getTime() + 10 * 60_000;
    const exhausted = {
      "x-ratelimit-remaining": "0",
      "x-ratelimit-reset": String(reset / 1000),
    };
    const secondary = { message: "You have exceeded a secondary rate limit." };

    const limited = async () => {
      const error = await failure();
      expect(error).toBeInstanceOf(GithubRateLimitedException);
      return (error as GithubRateLimitedException).retryAt.getTime();
    };

    it.each([
      [
        "403 with retry-after",
        () => json({}, 403, { "retry-after": "30" }),
        NOW.getTime() + 30_000,
      ],
      [
        "429 with retry-after",
        () => json({}, 429, { "retry-after": "30" }),
        NOW.getTime() + 30_000,
      ],
      ["403 with nothing left", () => json({}, 403, exhausted), reset],
      [
        "403 of a secondary limit",
        () => json(secondary, 403),
        NOW.getTime() + 60_000,
      ],
      [
        "403 of a secondary limit with requests left",
        () =>
          json(secondary, 403, { ...exhausted, "x-ratelimit-remaining": "9" }),
        NOW.getTime() + 60_000,
      ],
      [
        "a GraphQL error with nothing left",
        () => json({ errors: [{ type: "RATE_LIMITED" }] }, 200, exhausted),
        reset,
      ],
      [
        "a GraphQL error alone",
        () => json({ errors: [{ type: "RATE_LIMITED" }] }),
        NOW.getTime() + 60_000,
      ],
      [
        "a GraphQL error of a secondary limit",
        () => json({ errors: [secondary] }, 200, { "retry-after": "30" }),
        NOW.getTime() + 30_000,
      ],
      // A date that is not in the future would let the job ask again at once.
      [
        "a reset that already passed",
        () =>
          json({}, 403, {
            ...exhausted,
            "x-ratelimit-reset": String(NOW.getTime() / 1000 - 30),
          }),
        NOW.getTime() + 60_000,
      ],
      [
        "nothing left and no reset",
        () => json({}, 403, { "x-ratelimit-remaining": "0" }),
        NOW.getTime() + 60_000,
      ],
      [
        "a retry-after that is not in seconds",
        () => json({}, 429, { "retry-after": "Fri, 01 Jan 2027 00:00:00 GMT" }),
        NOW.getTime() + 60_000,
      ],
    ])(
      "waits after %s, and sends nothing meanwhile",
      async (_, graphql, retryAt) => {
        const fetch = github({ graphql });

        expect(await limited()).toBe(retryAt);

        fetch.mockClear();
        vi.setSystemTime(retryAt - 1);
        expect(await limited()).toBe(retryAt);
        expect(fetch).not.toHaveBeenCalled();

        vi.setSystemTime(retryAt);
        await failure().catch(() => undefined);
        expect(fetch).toHaveBeenCalled();
      },
    );

    it("keeps a page that leaves nothing, and then waits", async () => {
      const fetch = github({
        graphql: () =>
          data({ node: { releases: connection([], "next") } }, exhausted),
      });

      expect((await read()).nextCursor).toBe("next");

      fetch.mockClear();
      expect(await limited()).toBe(reset);
      expect(fetch).not.toHaveBeenCalled();
    });

    it("does not stop GraphQL for the allowance of REST", async () => {
      const fetch = github({
        repository: () => json({ node_id: "R_node" }, 200, exhausted),
      });
      await read();
      fetch.mockClear();

      await read();

      expect(paths(fetch)).toEqual(["/graphql"]);
    });

    it("sends no REST request while REST has nothing left", async () => {
      const fetch = github({
        installations: () => json({}, 403, exhausted),
      });

      expect(await limited()).toBe(reset);
      fetch.mockClear();
      expect(await limited()).toBe(reset);
      expect(fetch).not.toHaveBeenCalled();
    });

    it("stops REST too after a secondary limit of GraphQL", async () => {
      let blocks = false;
      const fetch = github({
        graphql: () => (blocks ? json(secondary, 403) : emptyReleases()),
      });
      await read();
      blocks = true;
      await limited();
      fetch.mockClear();

      // Another repository would need REST.
      await expect(
        adapter.readPage({
          repositoryId: "43",
          collection: "releases",
          cursor: null,
        }),
      ).rejects.toThrow(GithubRateLimitedException);
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe("errors", () => {
    const BODY = "s3cret-body";

    it.each([
      ["an error status", { graphql: () => json(BODY, 502) }],
      ["a 403 that is no limit", { graphql: () => json(BODY, 403) }],
      ["a body that is not JSON", { graphql: () => json(BODY) }],
      ["a body with another shape", { graphql: () => data({ node: BODY }) }],
      [
        "GraphQL errors next to data",
        {
          graphql: () =>
            json({
              data: { node: { releases: connection([]) } },
              errors: [{ type: "FORBIDDEN", message: BODY }],
            }),
        },
      ],
      [
        "a token that no header can carry",
        { token: () => json({ token: `${BODY}\n`, expires_at: T1 }) },
      ],
      [
        "a network error",
        {
          graphql: () => {
            throw new TypeError("fetch failed");
          },
        },
      ],
    ])("is unavailable on %s", async (_, answers) => {
      github(answers);

      const error = await failure();

      expect(error).toBeInstanceOf(GithubUnavailableException);
      const said = inspect(error, { depth: 10 });
      expect(said).not.toContain(BODY);
      expect(said).not.toContain(TOKEN);
      expect(said).not.toContain("PRIVATE KEY");
    });

    it.each([
      ["the App has no installation", { installations: () => json([]) }],
      [
        "the installation is suspended",
        { installations: () => json([{ id: 7, suspended_at: T1 }]) },
      ],
      [
        "GitHub rejected the credentials",
        { installations: () => json({}, 401) },
      ],
    ])("is not connected when %s", async (reason, answers) => {
      github(answers);

      const error = await failure();

      expect(error).toBeInstanceOf(GithubAppNotConnectedException);
      expect((error.cause as Error).message).toBe(reason);
    });
  });
});
