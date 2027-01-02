// A local GitHub with one installation and a history, so the tests need no
// real one.
import { createPublicKey, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { jwtVerify } from "jose";

const INSTALLATION_ID = 7;

export type ICollection =
  "issues" | "pull-requests" | "commits" | "releases" | "tags";

/** A request of one page of a collection of a repository. */
export interface IPageRequest {
  repositoryId: number;
  collection: ICollection;
  /** From 0. */
  page: number;
}

export interface IFailure {
  collection: ICollection;
  page: number;
  status: number;
  headers?: Record<string, string>;
}

const COLLECTIONS: [string, ICollection][] = [
  ["issues(first:", "issues"],
  ["pullRequests(first:", "pull-requests"],
  ["history(first:", "commits"],
  ["releases(first:", "releases"],
  ["refs(refPrefix:", "tags"],
];

const ana = { __typename: "User", login: "ana" };
const bot = { __typename: "Bot", login: "robot" };
const at = (day: number) => `2026-01-0${day}T10:00:00Z`;

const connection = (nodes: object[], page: number, pages: number) => ({
  pageInfo: {
    hasNextPage: page + 1 < pages,
    endCursor: String(page + 1),
  },
  nodes,
});

const timeline = (...nodes: object[]) => connection(nodes, 0, 1);

/** The planning statuses of every repository, as REST gives them. */
const STATUSES = [
  { id: 0, name: "Backlog", category: "backlog" },
  { id: 2, name: "In progress", category: "started" },
];

const issue = (number: number, ...events: object[]) => ({
  id: `I_${number}`,
  number,
  title: `Issue ${number}`,
  url: `https://github.example/acme/web/issues/${number}`,
  createdAt: at(1),
  author: ana,
  timelineItems: timeline(...events),
  status: null as { name: string } | null,
});

const commit = (oid: string) => ({
  oid,
  committedDate: at(3),
  additions: 2,
  deletions: 1,
  parents: { totalCount: 1 },
  author: { name: "Ana", user: ana },
});

/**
 * The same history for every repository, with two pages where it says. A changed
 * one has its issue 2 in progress and linked by hand to the pull request, and
 * a released one has a second release.
 */
function answerPage(
  { repositoryId, collection, page }: IPageRequest,
  changed: boolean,
  released: boolean,
) {
  const repository = { databaseId: repositoryId };
  switch (collection) {
    case "issues": {
      const first = issue(
        1,
        {
          __typename: "LabeledEvent",
          createdAt: at(2),
          actor: bot,
          label: { id: "LA_1", name: "bug" },
        },
        {
          __typename: "ClosedEvent",
          createdAt: at(4),
          actor: ana,
          stateReason: "COMPLETED",
          closer: { __typename: "PullRequest", number: 3, repository },
        },
      );
      const link = {
        __typename: "ConnectedEvent",
        createdAt: at(6),
        actor: ana,
        source: { __typename: "Issue", number: 2, repository },
        subject: { __typename: "PullRequest", number: 3, repository },
      };
      const second = {
        ...issue(
          2,
          {
            __typename: "CrossReferencedEvent",
            createdAt: at(2),
            actor: ana,
            willCloseTarget: false,
            source: { __typename: "Issue", number: 1, repository },
          },
          ...(changed ? [link] : []),
        ),
        status: changed ? { name: "In progress" } : null,
      };
      return { issues: connection([[first], [second]][page]!, page, 2) };
    }
    case "pull-requests":
      return {
        pullRequests: connection(
          [
            {
              ...issue(3, {
                __typename: "ReadyForReviewEvent",
                createdAt: at(2),
                actor: ana,
              }),
              isDraft: false,
              baseRefName: "main",
              headRefName: "feat/x",
              mergedAt: at(4),
              mergedBy: ana,
              mergeCommit: { oid: "bbb" },
              additions: 10,
              deletions: 3,
            },
          ],
          0,
          1,
        ),
      };
    case "commits":
      return {
        defaultBranchRef: {
          target: {
            history: connection([commit(["aaa", "bbb"][page]!)], page, 2),
          },
        },
      };
    case "releases": {
      const release = (id: number, name: string, tag: string, day: number) => ({
        databaseId: id,
        isDraft: false,
        isPrerelease: false,
        name,
        tagName: tag,
        url: `https://github.example/acme/web/releases/tag/${tag}`,
        publishedAt: at(day),
        author: ana,
      });
      return {
        releases: connection(
          [
            release(90, "First", "v1.0.0", 5),
            ...(released ? [release(91, "Second", "v2.0.0", 7)] : []),
          ],
          0,
          1,
        ),
      };
    }
    case "tags":
      return {
        refs: connection(
          [
            {
              name: "v1.0.0",
              target: { oid: "bbb", committedDate: at(3) },
            },
          ],
          0,
          1,
        ),
      };
  }
}

export async function startFakeGithub() {
  // The public half of the key that `setup-env.ts` gives to the app.
  const publicKey = createPublicKey(
    Buffer.from(process.env["GITHUB_APP_PRIVATE_KEY"]!, "base64").toString(),
  );
  const tokens = new Set<string>();

  const github = {
    url: "",
    /** The repositories of the installation, by their numeric id. */
    repositories: new Set<number>(),
    /** The ones where something changed since the first read. */
    changed: new Set<number>(),
    /** The ones with a release that was published after the first read. */
    released: new Set<number>(),
    /** Every request, with the token ones. */
    requests: 0,
    /** The pages that were asked for. */
    pages: [] as IPageRequest[],
    /** The next request of that page gets this instead. */
    failure: undefined as IFailure | undefined,
  };

  const isApp = async (credential: string) =>
    jwtVerify(credential, publicKey, {
      algorithms: ["RS256"],
      issuer: process.env["GITHUB_APP_ID"]!,
      maxTokenAge: "10m",
    }).then(
      () => true,
      () => false,
    );

  type IAnswer = [number, object, Record<string, string>?];

  const graphql = async (request: IncomingMessage): Promise<IAnswer> => {
    let sent = "";
    for await (const chunk of request) sent += String(chunk);
    const { query, variables } = JSON.parse(sent) as {
      query: string;
      variables: { id: string; cursor: string | null };
    };
    const wanted: IPageRequest = {
      repositoryId: Number(variables.id.replace("R_", "")),
      collection: COLLECTIONS.find(([text]) => query.includes(text))![1],
      page: Number(variables.cursor ?? 0),
    };
    github.pages.push(wanted);
    const { failure } = github;
    if (
      failure?.collection === wanted.collection &&
      failure.page === wanted.page
    ) {
      github.failure = undefined;
      return [failure.status, {}, failure.headers];
    }
    const changed = github.changed.has(wanted.repositoryId);
    const released = github.released.has(wanted.repositoryId);
    return [200, { data: { node: answerPage(wanted, changed, released) } }];
  };

  const answer = async (request: IncomingMessage): Promise<IAnswer> => {
    const { url, method, headers } = request;
    const { pathname } = new URL(url!, github.url);
    const credential = headers.authorization?.replace("Bearer ", "") ?? "";
    github.requests += 1;
    // As GitHub, which asks for one.
    if (!headers["user-agent"]) return [403, {}];
    const repository = /^\/repositories\/(\d+)(\/planning-statuses)?$/.exec(
      pathname,
    );
    if (pathname === "/graphql" || repository) {
      if (!tokens.has(credential)) return [401, {}];
      if (!repository) return graphql(request);
      const id = Number(repository[1]);
      if (!github.repositories.has(id)) return [404, {}];
      return [200, repository[2] ? STATUSES : { node_id: `R_${id}` }];
    }
    if (!(await isApp(credential))) return [401, {}];
    if (method === "GET" && pathname === "/app/installations") {
      return [200, [{ id: INSTALLATION_ID, suspended_at: null }]];
    }
    if (
      method === "POST" &&
      pathname === `/app/installations/${INSTALLATION_ID}/access_tokens`
    ) {
      const token = `ghs_${randomUUID()}`;
      tokens.add(token);
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
      return [201, { token, expires_at: expiresAt }];
    }
    return [404, {}];
  };

  const server = createServer((request, response) => {
    void answer(request).then(([status, body, headers]) => {
      response
        .writeHead(status, { "content-type": "application/json", ...headers })
        .end(JSON.stringify(body));
    });
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  server.unref();
  github.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return github;
}
