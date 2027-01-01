import { Inject, Injectable } from "@nestjs/common";
import { SignJWT } from "jose";
import { z } from "zod";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubAppNotConnectedException } from "@/contexts/history/domain/exceptions/github-app-not-connected/github-app-not-connected.exception";
import { GithubRateLimitedException } from "@/contexts/history/domain/exceptions/github-rate-limited/github-rate-limited.exception";
import { GithubUnavailableException } from "@/contexts/history/domain/exceptions/github-unavailable/github-unavailable.exception";
import type {
  IGithubHistoryPort,
  IGithubHistoryPortInput,
  IGithubHistoryPortResult,
} from "@/contexts/history/application/ports/github-history/github-history.port";
import type {
  IGithubActor,
  IGithubFact,
  IGithubFactChange,
  IGithubSubject,
} from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";

const TIMEOUT = 15_000;
const MINUTE = 60_000;
const TOKEN_MARGIN = 5 * MINUTE;

/** GitHub gives each one its own allowance. */
type Api = "rest" | "graphql";

// GraphQL

const ACTOR = "{ __typename login }";
const SUBJECT = `{
  ... on Issue { __typename number repository { databaseId } }
  ... on PullRequest { __typename number repository { databaseId } }
}`;
const PAGE_INFO = "pageInfo { hasNextPage endCursor }";

const event = (type: string, fields = "") =>
  `... on ${type} { createdAt actor ${ACTOR} ${fields} }`;

const COMMON_EVENTS = [
  event(
    "ClosedEvent",
    `stateReason closer {
      __typename
      ... on PullRequest { number repository { databaseId } }
      ... on Commit { oid repository { databaseId } }
    }`,
  ),
  event("ReopenedEvent"),
  event("RenamedTitleEvent", "previousTitle currentTitle"),
  event("LabeledEvent", "label { id name }"),
  event("UnlabeledEvent", "label { id name }"),
  ...["AssignedEvent", "UnassignedEvent"].map((type) =>
    event(
      type,
      `assignee {
        ... on User { login }
        ... on Bot { login }
        ... on Mannequin { login }
        ... on Organization { login }
      }`,
    ),
  ),
  event("MilestonedEvent", "milestoneTitle"),
  event("DemilestonedEvent", "milestoneTitle"),
  event("CrossReferencedEvent", `willCloseTarget source ${SUBJECT}`),
  event("ConnectedEvent", `source ${SUBJECT} subject ${SUBJECT}`),
  event("DisconnectedEvent", `source ${SUBJECT} subject ${SUBJECT}`),
];
const COMMON_TYPES =
  "CLOSED_EVENT REOPENED_EVENT RENAMED_TITLE_EVENT LABELED_EVENT " +
  "UNLABELED_EVENT ASSIGNED_EVENT UNASSIGNED_EVENT MILESTONED_EVENT " +
  "DEMILESTONED_EVENT CROSS_REFERENCED_EVENT CONNECTED_EVENT " +
  "DISCONNECTED_EVENT";

/** The types of event of one kind of item, and what is read of each. */
type Timeline = readonly [types: string, events: readonly string[]];

const timeline = ([types, events]: Timeline, cursor = "") =>
  `timelineItems(first: 100, ${cursor}itemTypes: [${COMMON_TYPES} ${types}]) {
    ${PAGE_INFO} nodes { __typename ${events.join(" ")} }
  }`;

const ISSUE_TIMELINE: Timeline = [
  "PARENT_ISSUE_ADDED_EVENT PARENT_ISSUE_REMOVED_EVENT " +
    "BLOCKED_BY_ADDED_EVENT BLOCKED_BY_REMOVED_EVENT",
  [
    ...COMMON_EVENTS,
    event(
      "ParentIssueAddedEvent",
      "parent { number repository { databaseId } }",
    ),
    event(
      "ParentIssueRemovedEvent",
      "parent { number repository { databaseId } }",
    ),
    event(
      "BlockedByAddedEvent",
      "blockingIssue { number repository { databaseId } }",
    ),
    event(
      "BlockedByRemovedEvent",
      "blockingIssue { number repository { databaseId } }",
    ),
  ],
];
const PULL_REQUEST_TIMELINE: Timeline = [
  "READY_FOR_REVIEW_EVENT CONVERT_TO_DRAFT_EVENT",
  [
    ...COMMON_EVENTS,
    event("ReadyForReviewEvent"),
    event("ConvertToDraftEvent"),
  ],
];

const ofRepository = (selection: string) =>
  `query ($id: ID!, $cursor: String) {
    node(id: $id) { ... on Repository { ${selection} } }
  }`;

const ITEM = `id number title url createdAt author ${ACTOR}`;
const OLDEST_FIRST = "orderBy: {field: CREATED_AT, direction: ASC}";

const ISSUES_QUERY = ofRepository(
  `issues(first: 25, after: $cursor, ${OLDEST_FIRST}) {
    ${PAGE_INFO} nodes { ${ITEM} status { name } ${timeline(ISSUE_TIMELINE)} }
  }`,
);
const PULL_REQUESTS_QUERY = ofRepository(
  `pullRequests(first: 25, after: $cursor, ${OLDEST_FIRST}) {
    ${PAGE_INFO} nodes {
      ${ITEM} isDraft baseRefName headRefName
      mergedAt mergedBy ${ACTOR} mergeCommit { oid } additions deletions
      ${timeline(PULL_REQUEST_TIMELINE)}
    }
  }`,
);

const restOfTimeline = (type: "Issue" | "PullRequest", items: Timeline) =>
  `query ($id: ID!, $cursor: String) {
    node(id: $id) { ... on ${type} { ${timeline(items, "after: $cursor, ")} } }
  }`;

const COMMITS_QUERY = ofRepository(
  `defaultBranchRef { target { ... on Commit {
    history(first: 100, after: $cursor) {
      ${PAGE_INFO} nodes {
        oid committedDate additions deletions parents { totalCount }
        author { name user ${ACTOR} }
      }
    }
  } } }`,
);
const RELEASES_QUERY = ofRepository(
  `releases(first: 100, after: $cursor, ${OLDEST_FIRST}) {
    ${PAGE_INFO} nodes {
      databaseId isDraft isPrerelease name tagName url publishedAt
      author ${ACTOR}
    }
  }`,
);
// Oldest first, so that a new tag does not move the ones of later pages.
const TAGS_QUERY = ofRepository(
  `refs(refPrefix: "refs/tags/", first: 100, after: $cursor,
      orderBy: {field: TAG_COMMIT_DATE, direction: ASC}) {
    ${PAGE_INFO} nodes {
      name target {
        oid
        ... on Commit { committedDate }
        ... on Tag {
          tagger { date user ${ACTOR} }
          target { ... on Commit { committedDate } }
        }
      }
    }
  }`,
);

// Answers

const date = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value).toISOString());
const actor = z
  .object({ __typename: z.string(), login: z.string() })
  .nullable();
const repository = z.object({ databaseId: z.int() });
const numbered = z.object({ number: z.int(), repository });
const subjectRef = numbered.extend({
  __typename: z.enum(["Issue", "PullRequest"]),
});

const connection = <T extends z.ZodType>(node: T) =>
  z.object({
    pageInfo: z.object({
      hasNextPage: z.boolean(),
      endCursor: z.string().nullable(),
    }),
    nodes: z.array(node),
  });

const happened = { createdAt: date, actor };
const timelineEvent = <T extends string, S extends z.ZodRawShape>(
  type: T,
  shape: S,
) => z.object({ __typename: z.literal(type), ...happened, ...shape });

const label = z.object({ id: z.string(), name: z.string() });
const assignee = z.object({ login: z.string() }).nullable();
const link = { source: subjectRef, subject: subjectRef };

const timelineItem = z.discriminatedUnion("__typename", [
  timelineEvent("ClosedEvent", {
    stateReason: z
      .enum(["COMPLETED", "NOT_PLANNED", "DUPLICATE", "REOPENED"])
      .nullable(),
    closer: z
      .discriminatedUnion("__typename", [
        numbered.extend({ __typename: z.literal("PullRequest") }),
        z.object({
          __typename: z.literal("Commit"),
          oid: z.string(),
          repository,
        }),
        z.object({ __typename: z.literal("ProjectV2") }),
      ])
      .nullable(),
  }),
  timelineEvent("ReopenedEvent", {}),
  timelineEvent("RenamedTitleEvent", {
    previousTitle: z.string(),
    currentTitle: z.string(),
  }),
  timelineEvent("LabeledEvent", { label }),
  timelineEvent("UnlabeledEvent", { label }),
  timelineEvent("AssignedEvent", { assignee }),
  timelineEvent("UnassignedEvent", { assignee }),
  timelineEvent("MilestonedEvent", { milestoneTitle: z.string() }),
  timelineEvent("DemilestonedEvent", { milestoneTitle: z.string() }),
  timelineEvent("CrossReferencedEvent", {
    willCloseTarget: z.boolean(),
    source: subjectRef,
  }),
  timelineEvent("ConnectedEvent", link),
  timelineEvent("DisconnectedEvent", link),
  timelineEvent("ParentIssueAddedEvent", { parent: numbered.nullable() }),
  timelineEvent("ParentIssueRemovedEvent", { parent: numbered.nullable() }),
  timelineEvent("BlockedByAddedEvent", { blockingIssue: numbered.nullable() }),
  timelineEvent("BlockedByRemovedEvent", {
    blockingIssue: numbered.nullable(),
  }),
  timelineEvent("ReadyForReviewEvent", {}),
  timelineEvent("ConvertToDraftEvent", {}),
]);
type TimelineItem = z.infer<typeof timelineItem>;

const item = z.object({
  id: z.string(),
  number: z.int(),
  title: z.string(),
  url: z.url(),
  createdAt: date,
  author: actor,
  timelineItems: connection(timelineItem),
});
const issue = item.extend({
  status: z.object({ name: z.string() }).nullable(),
});
const pullRequest = item.extend({
  isDraft: z.boolean(),
  baseRefName: z.string(),
  headRefName: z.string(),
  mergedAt: date.nullable(),
  mergedBy: actor,
  mergeCommit: z.object({ oid: z.string() }).nullable(),
  additions: z.int(),
  deletions: z.int(),
});
type Item = z.infer<typeof item>;
type Issue = z.infer<typeof issue>;
type PullRequest = z.infer<typeof pullRequest>;

const commit = z.object({
  oid: z.string(),
  committedDate: date,
  additions: z.int(),
  deletions: z.int(),
  parents: z.object({ totalCount: z.int() }),
  author: z.object({ name: z.string().nullable(), user: actor }).nullable(),
});
const release = z.object({
  databaseId: z.int(),
  isDraft: z.boolean(),
  isPrerelease: z.boolean(),
  name: z.string().nullable(),
  tagName: z.string(),
  url: z.url(),
  publishedAt: date.nullable(),
  author: actor,
});
const tag = z.object({
  name: z.string(),
  target: z.object({
    oid: z.string(),
    committedDate: date.optional(),
    tagger: z.object({ date: date.nullable(), user: actor }).nullish(),
    target: z.object({ committedDate: date.optional() }).optional(),
  }),
});

const ofNode = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ data: z.object({ node: z.object(shape) }) });

const errorsSchema = z.object({
  errors: z
    .array(z.object({ type: z.string().optional().catch(undefined) }))
    .nonempty(),
});
const installationsSchema = z.array(
  z.object({ id: z.int().positive(), suspended_at: z.string().nullable() }),
);
const tokenSchema = z.object({
  // Only what a header can carry: else the error of `fetch` would say it.
  token: z.string().regex(/^[\x21-\x7e]+$/),
  expires_at: z.iso.datetime({ offset: true }),
});
const repositorySchema = z.object({ node_id: z.string() });
const statusesSchema = z.array(z.object({ id: z.int(), name: z.string() }));

// Facts

function toActor(
  found: { __typename: string; login: string } | null | undefined,
): IGithubActor | null {
  if (!found) return null;
  const types: Record<string, IGithubActor["type"]> = {
    User: "user",
    Bot: "bot",
  };
  return {
    login: toLogin(found.login),
    type: types[found.__typename] ?? "other",
  };
}

const toLogin = (login: string) => login.replace(/\[bot\]$/, "");

const toSubject = (
  type: IGithubSubject["type"],
  id: string | number,
  of: { databaseId: number },
): IGithubSubject => ({
  repositoryId: String(of.databaseId),
  type,
  id: String(id),
});

const fromRef = (ref: z.infer<typeof subjectRef>) =>
  toSubject(
    ref.__typename === "Issue" ? "issue" : "pull-request",
    ref.number,
    ref.repository,
  );

const isSame = (one: IGithubSubject, other: IGithubSubject) =>
  one.repositoryId === other.repositoryId &&
  one.type === other.type &&
  one.id === other.id;

const REASONS = {
  COMPLETED: "completed",
  NOT_PLANNED: "not-planned",
  DUPLICATE: "duplicate",
  REOPENED: null,
} as const;

/** Null when GitHub no longer has the other side of it. */
function toChange(
  found: TimelineItem,
  subject: IGithubSubject,
): IGithubFactChange | null {
  switch (found.__typename) {
    case "ClosedEvent": {
      const { closer, stateReason } = found;
      return {
        kind: "closed",
        details: {
          reason: stateReason && REASONS[stateReason],
          by:
            closer?.__typename === "PullRequest"
              ? toSubject("pull-request", closer.number, closer.repository)
              : closer?.__typename === "Commit"
                ? toSubject("commit", closer.oid, closer.repository)
                : null,
        },
      };
    }
    case "ReopenedEvent":
      return { kind: "reopened", details: {} };
    case "ReadyForReviewEvent":
      return { kind: "ready-for-review", details: {} };
    case "ConvertToDraftEvent":
      return { kind: "converted-to-draft", details: {} };
    case "RenamedTitleEvent":
      return {
        kind: "renamed",
        details: { from: found.previousTitle, to: found.currentTitle },
      };
    case "LabeledEvent":
      return { kind: "labeled", details: found.label };
    case "UnlabeledEvent":
      return { kind: "unlabeled", details: found.label };
    case "AssignedEvent":
    case "UnassignedEvent":
      return (
        found.assignee && {
          kind:
            found.__typename === "AssignedEvent" ? "assigned" : "unassigned",
          details: { login: toLogin(found.assignee.login) },
        }
      );
    case "MilestonedEvent":
      return { kind: "milestoned", details: { title: found.milestoneTitle } };
    case "DemilestonedEvent":
      return { kind: "demilestoned", details: { title: found.milestoneTitle } };
    case "ParentIssueAddedEvent":
    case "ParentIssueRemovedEvent":
      return (
        found.parent && {
          kind:
            found.__typename === "ParentIssueAddedEvent"
              ? "parent-added"
              : "parent-removed",
          details: {
            parent: toSubject(
              "issue",
              found.parent.number,
              found.parent.repository,
            ),
          },
        }
      );
    case "BlockedByAddedEvent":
    case "BlockedByRemovedEvent":
      return (
        found.blockingIssue && {
          kind:
            found.__typename === "BlockedByAddedEvent"
              ? "blocker-added"
              : "blocker-removed",
          details: {
            blocker: toSubject(
              "issue",
              found.blockingIssue.number,
              found.blockingIssue.repository,
            ),
          },
        }
      );
    case "CrossReferencedEvent":
      return {
        kind: "referenced",
        details: {
          source: fromRef(found.source),
          closes: found.willCloseTarget,
        },
      };
    case "ConnectedEvent":
    case "DisconnectedEvent": {
      // The side that is not this timeline: on an issue, the pull request.
      const source = [found.source, found.subject]
        .map(fromRef)
        .find((side) => !isSame(side, subject));
      return source
        ? {
            kind: found.__typename === "ConnectedEvent" ? "linked" : "unlinked",
            details: { source },
          }
        : null;
    }
  }
}

function timelineFacts(
  items: TimelineItem[],
  subject: IGithubSubject,
): IGithubFact[] {
  return items.flatMap((found) => {
    const change = toChange(found, subject);
    return change
      ? [
          {
            ...change,
            subject,
            happenedAt: found.createdAt,
            actor: toActor(found.actor),
          },
        ]
      : [];
  });
}

/** The title that it had when it was opened. */
function firstTitle({ title, timelineItems }: Item): string {
  const renamed = timelineItems.nodes.find(
    (found) => found.__typename === "RenamedTitleEvent",
  );
  return renamed?.previousTitle ?? title;
}

function issueFacts(
  repositoryId: string,
  issue: Issue,
  status: { id: string; name: string } | null,
  readAt: string,
): IGithubFact[] {
  const subject: IGithubSubject = {
    repositoryId,
    type: "issue",
    id: String(issue.number),
  };
  return [
    {
      kind: "issue-opened",
      details: { title: firstTitle(issue), url: issue.url },
      subject,
      happenedAt: issue.createdAt,
      actor: toActor(issue.author),
    },
    ...timelineFacts(issue.timelineItems.nodes, subject),
    {
      kind: "status-changed",
      details: { status, inferred: true },
      subject,
      happenedAt: readAt,
      actor: null,
    },
  ];
}

function pullRequestFacts(
  repositoryId: string,
  pull: PullRequest,
): IGithubFact[] {
  const subject: IGithubSubject = {
    repositoryId,
    type: "pull-request",
    id: String(pull.number),
  };
  const { mergedAt } = pull;
  // The first change of the draft says how it started.
  const draftChange = pull.timelineItems.nodes.find(
    ({ __typename }) =>
      __typename === "ReadyForReviewEvent" ||
      __typename === "ConvertToDraftEvent",
  );
  const facts: IGithubFact[] = [
    {
      kind: "pull-request-opened",
      details: {
        title: firstTitle(pull),
        url: pull.url,
        draft: draftChange
          ? draftChange.__typename === "ReadyForReviewEvent"
          : pull.isDraft,
        baseBranch: pull.baseRefName,
        headBranch: pull.headRefName,
      },
      subject,
      happenedAt: pull.createdAt,
      actor: toActor(pull.author),
    },
    // The closing of a merge is the merge itself.
    ...timelineFacts(
      pull.timelineItems.nodes.filter(
        (found) =>
          !(
            mergedAt &&
            found.__typename === "ClosedEvent" &&
            found.createdAt >= mergedAt
          ),
      ),
      subject,
    ),
  ];
  if (mergedAt) {
    facts.push({
      kind: "merged",
      details: {
        sha: pull.mergeCommit?.oid ?? null,
        additions: pull.additions,
        deletions: pull.deletions,
      },
      subject,
      happenedAt: mergedAt,
      actor: toActor(pull.mergedBy),
    });
  }
  return facts;
}

function commitFact(
  repositoryId: string,
  found: z.infer<typeof commit>,
): IGithubFact {
  return {
    kind: "committed",
    details: {
      authorName: found.author?.name ?? null,
      parents: found.parents.totalCount,
      additions: found.additions,
      deletions: found.deletions,
    },
    subject: { repositoryId, type: "commit", id: found.oid },
    happenedAt: found.committedDate,
    actor: toActor(found.author?.user),
  };
}

function releaseFacts(
  repositoryId: string,
  found: z.infer<typeof release>,
): IGithubFact[] {
  if (found.isDraft || !found.publishedAt) return [];
  return [
    {
      kind: "release-published",
      details: {
        tag: found.tagName,
        name: found.name,
        prerelease: found.isPrerelease,
        url: found.url,
      },
      subject: {
        repositoryId,
        type: "release",
        id: String(found.databaseId),
      },
      happenedAt: found.publishedAt,
      actor: toActor(found.author),
    },
  ];
}

function tagFacts(
  repositoryId: string,
  { name, target }: z.infer<typeof tag>,
): IGithubFact[] {
  const happenedAt =
    target.tagger?.date ?? target.committedDate ?? target.target?.committedDate;
  // A tag of a tree or of a file has no date.
  if (!happenedAt) return [];
  return [
    {
      kind: "tag-created",
      details: { sha: target.oid },
      subject: { repositoryId, type: "tag", id: name },
      happenedAt,
      actor: toActor(target.tagger?.user),
    },
  ];
}

const page = <T>(
  {
    pageInfo,
  }: { pageInfo: { hasNextPage: boolean; endCursor: string | null } },
  facts: T[],
) => ({ facts, nextCursor: pageInfo.hasNextPage ? pageInfo.endCursor : null });

/** Reads the history of a repository as the installation of the App. */
@Injectable()
export class HistoryGithubAdapter implements IGithubHistoryPort {
  private token?: { value: string; renewAt: number };
  private readonly nodeIds = new Map<string, string>();
  private readonly blockedUntil: Record<Api, number> = { rest: 0, graphql: 0 };

  constructor(
    @Inject(GITHUB_CONFIG_TOKEN) private readonly config: IGithubConfig,
  ) {}

  async readPage({
    repositoryId,
    collection,
    cursor,
  }: IGithubHistoryPortInput): Promise<IGithubHistoryPortResult> {
    // Every page needs GraphQL: no token is asked for while it is blocked.
    this.assertNotBlocked("graphql");
    const variables = { id: await this.nodeId(repositoryId), cursor };
    switch (collection) {
      case "issues": {
        // Before the request: a later change is newer than this status.
        const readAt = new Date().toISOString();
        const { issues } = await this.query(
          ISSUES_QUERY,
          variables,
          ofNode({ issues: connection(issue) }),
        );
        const statusOf = await this.statuses(repositoryId, issues.nodes);
        const facts: IGithubFact[] = [];
        for (const found of issues.nodes) {
          await this.readRest(found, "Issue", ISSUE_TIMELINE);
          facts.push(
            ...issueFacts(repositoryId, found, statusOf(found), readAt),
          );
        }
        return page(issues, facts);
      }
      case "pull-requests": {
        const { pullRequests } = await this.query(
          PULL_REQUESTS_QUERY,
          variables,
          ofNode({ pullRequests: connection(pullRequest) }),
        );
        const facts: IGithubFact[] = [];
        for (const pull of pullRequests.nodes) {
          await this.readRest(pull, "PullRequest", PULL_REQUEST_TIMELINE);
          facts.push(...pullRequestFacts(repositoryId, pull));
        }
        return page(pullRequests, facts);
      }
      case "commits": {
        const { defaultBranchRef } = await this.query(
          COMMITS_QUERY,
          variables,
          ofNode({
            defaultBranchRef: z
              .object({
                target: z.object({ history: connection(commit) }),
              })
              .nullable(),
          }),
        );
        // An empty repository has no branch.
        if (!defaultBranchRef) return { facts: [], nextCursor: null };
        const { history } = defaultBranchRef.target;
        return page(
          history,
          history.nodes.map((found) => commitFact(repositoryId, found)),
        );
      }
      case "releases": {
        const { releases } = await this.query(
          RELEASES_QUERY,
          variables,
          ofNode({ releases: connection(release) }),
        );
        return page(
          releases,
          releases.nodes.flatMap((found) => releaseFacts(repositoryId, found)),
        );
      }
      case "tags": {
        const { refs } = await this.query(
          TAGS_QUERY,
          variables,
          ofNode({ refs: connection(tag) }),
        );
        return page(
          refs,
          refs.nodes.flatMap((found) => tagFacts(repositoryId, found)),
        );
      }
    }
  }

  /**
   * Gives the status of an issue with its REST id, the one of the webhooks:
   * GraphQL has another.
   */
  private async statuses(repositoryId: string, issues: Issue[]) {
    const ids = new Map<string, string>();
    if (issues.some(({ status }) => status)) {
      const token = await this.installationToken();
      const statuses = await this.request(
        "rest",
        "GET",
        `/repositories/${encodeURIComponent(repositoryId)}/planning-statuses`,
        token,
        statusesSchema,
      );
      for (const { id, name } of statuses) ids.set(name, String(id));
    }
    return ({ status }: Issue) => {
      if (!status) return null;
      const id = ids.get(status.name);
      // The page is tried again later.
      if (id === undefined) {
        throw new GithubUnavailableException({
          cause: new Error("GitHub does not list the status of an issue"),
        });
      }
      return { id, name: status.name };
    };
  }

  /** Adds to the item the timeline that did not fit in its page. */
  private async readRest(
    { id, timelineItems }: Item,
    type: "Issue" | "PullRequest",
    items: Timeline,
  ): Promise<void> {
    let { pageInfo } = timelineItems;
    while (pageInfo.hasNextPage) {
      const next = await this.query(
        restOfTimeline(type, items),
        { id, cursor: pageInfo.endCursor },
        ofNode({ timelineItems: connection(timelineItem) }),
      );
      timelineItems.nodes.push(...next.timelineItems.nodes);
      pageInfo = next.timelineItems.pageInfo;
    }
  }

  private async query<T>(
    query: string,
    variables: { id: string; cursor: string | null },
    schema: z.ZodType<{ data: { node: T } }>,
  ): Promise<T> {
    const token = await this.installationToken();
    const { data } = await this.request(
      "graphql",
      "POST",
      "/graphql",
      token,
      schema,
      JSON.stringify({ query, variables }),
    );
    return data.node;
  }

  /** GraphQL knows a repository by its node id, and only REST gives it. */
  private async nodeId(repositoryId: string): Promise<string> {
    const known = this.nodeIds.get(repositoryId);
    if (known) return known;
    const token = await this.installationToken();
    const { node_id } = await this.request(
      "rest",
      "GET",
      `/repositories/${encodeURIComponent(repositoryId)}`,
      token,
      repositorySchema,
    );
    this.nodeIds.set(repositoryId, node_id);
    return node_id;
  }

  private async installationToken(): Promise<string> {
    if (this.token && Date.now() < this.token.renewAt) return this.token.value;
    const jwt = await this.appJwt();
    const [installation] = await this.request(
      "rest",
      "GET",
      "/app/installations",
      jwt,
      installationsSchema,
    );
    if (!installation) {
      throw new GithubAppNotConnectedException({
        reason: "the App has no installation",
      });
    }
    if (installation.suspended_at) {
      throw new GithubAppNotConnectedException({
        reason: "the installation is suspended",
      });
    }
    const { token, expires_at } = await this.request(
      "rest",
      "POST",
      `/app/installations/${installation.id}/access_tokens`,
      jwt,
      tokenSchema,
    );
    this.token = {
      value: token,
      renewAt: Date.parse(expires_at) - TOKEN_MARGIN,
    };
    return token;
  }

  private async appJwt(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    try {
      return await new SignJWT()
        .setProtectedHeader({ alg: "RS256" })
        .setIssuer(this.config.appId)
        .setIssuedAt(now - 60)
        .setExpirationTime(now + 9 * 60)
        .sign(this.config.privateKey);
    } catch (cause) {
      throw new GithubUnavailableException({ cause });
    }
  }

  private assertNotBlocked(api: Api): void {
    if (Date.now() < this.blockedUntil[api]) {
      throw new GithubRateLimitedException({
        retryAt: new Date(this.blockedUntil[api]),
      });
    }
  }

  private async request<T>(
    api: Api,
    method: "GET" | "POST",
    path: string,
    credential: string,
    schema: z.ZodType<T>,
    sent?: string,
  ): Promise<T> {
    this.assertNotBlocked(api);
    let response: Response;
    let text: string;
    try {
      response = await fetch(`${this.config.apiUrl}${path}`, {
        method,
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${credential}`,
          "x-github-api-version": "2022-11-28",
          "user-agent": "atalaya",
        },
        body: sent,
        signal: AbortSignal.timeout(TIMEOUT),
      });
      text = await response.text();
    } catch (cause) {
      throw new GithubUnavailableException({ cause });
    }
    const { status } = response;
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      // Not the error of the parser, which quotes the body.
    }
    // GraphQL answers 200 to its errors.
    const errors =
      api === "graphql" ? errorsSchema.safeParse(body).data?.errors : undefined;
    this.checkRateLimit(
      api,
      response,
      text,
      errors?.some(({ type }) => type === "RATE_LIMITED") ?? false,
      errors !== undefined,
    );
    if (status === 401) {
      this.token = undefined;
      throw new GithubAppNotConnectedException({
        reason: "GitHub rejected the credentials",
      });
    }
    const answered = `GitHub answered ${status} to ${method} ${path}`;
    const unavailable = (message: string) =>
      new GithubUnavailableException({ cause: new Error(message) });
    if (status < 200 || status > 299) throw unavailable(answered);
    if (body === undefined) {
      throw unavailable(`${answered} with a body that is not JSON`);
    }
    // A partial answer is never used.
    if (errors) {
      const types = errors.map(({ type }) => type ?? "with no type").join(", ");
      throw unavailable(`${answered} with GraphQL errors: ${types}`);
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new GithubUnavailableException({ cause: parsed.error });
    }
    return parsed.data;
  }

  /**
   * Remembers until when GitHub takes no more requests, and throws when it did
   * not take this one.
   */
  private checkRateLimit(
    api: Api,
    { status, headers }: Response,
    text: string,
    limitedByGraphql: boolean,
    failedInGraphql: boolean,
  ): void {
    const exhausted = headers.get("x-ratelimit-remaining") === "0";
    const reset = Number(headers.get("x-ratelimit-reset")) * 1000;
    if (exhausted) this.blockedUntil[api] = reset;

    const retryAfter = headers.get("retry-after");
    const secondary = /secondary rate limit/i.test(text);
    const refused =
      ((status === 403 || status === 429) &&
        (retryAfter !== null || exhausted || secondary)) ||
      // GraphQL can also answer 200 to a secondary limit.
      (failedInGraphql && secondary);
    if (!refused && !limitedByGraphql) return;

    const given =
      retryAfter !== null
        ? Date.now() + Number(retryAfter) * 1000
        : exhausted
          ? reset
          : 0;
    // A date that passed, or none, would let the job ask again at once.
    const until = given > Date.now() ? given : Date.now() + MINUTE;
    // A secondary limit is one for both.
    const apis: Api[] =
      retryAfter !== null || secondary ? ["rest", "graphql"] : [api];
    for (const blocked of apis) this.blockedUntil[blocked] = until;
    throw new GithubRateLimitedException({ retryAt: new Date(until) });
  }
}
