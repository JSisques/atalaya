import { describe, expect, it } from "vitest";
import type {
  IGithubFact,
  IGithubFactChange,
  IGithubSubject,
} from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { FactKeyValueObject } from "@/contexts/history/domain/value-objects/fact-key/fact-key.vo";
import { TimelineMapper } from "./timeline.mapper";

const subject = (type: IGithubSubject["type"], id: string): IGithubSubject => ({
  repositoryId: "42",
  type,
  id,
});

const ISSUE = subject("issue", "7");
const PULL = subject("pull-request", "3");

const day = (n: number) => `2026-01-0${n}T00:00:00Z`;
const date = (n: number) => new Date(day(n));

const fact = (
  of: IGithubSubject,
  n: number,
  change: IGithubFactChange,
  actor: IGithubFact["actor"] = null,
) => {
  const built: IGithubFact = {
    ...change,
    subject: of,
    happenedAt: day(n),
    actor,
  };
  return { ...built, key: FactKeyValueObject.of(built).value };
};

const mapper = new TimelineMapper();
const row = (facts: ReturnType<typeof fact>[]) =>
  mapper.toPersistence(facts)?.row;

const opened = (n = 1) =>
  fact(
    ISSUE,
    n,
    { kind: "issue-opened", details: { title: "A bug", url: "u/7" } },
    { login: "ana", type: "user" },
  );

const pullOpened = () =>
  fact(PULL, 1, {
    kind: "pull-request-opened",
    details: {
      title: "A fix",
      url: "u/3",
      draft: true,
      baseBranch: "main",
      headBranch: "fix",
    },
  });

const emptyIssue = {
  id: "42/issue/7",
  repositoryId: "42",
  number: 7,
  title: "A bug",
  url: "u/7",
  author: "ana",
  openedAt: date(1),
  closedAt: null,
  closeReason: null,
  statusId: null,
  statusName: null,
  milestone: null,
  labels: [],
  assignees: [],
  parent: null,
  blockedBy: [],
  pullRequests: [],
  referencedBy: [],
};

const emptyPull = {
  id: "42/pull-request/3",
  repositoryId: "42",
  number: 3,
  title: "A fix",
  url: "u/3",
  author: null,
  openedAt: date(1),
  draft: true,
  baseBranch: "main",
  headBranch: "fix",
  closedAt: null,
  mergedAt: null,
  additions: null,
  deletions: null,
  milestone: null,
  labels: [],
  assignees: [],
  referencedBy: [],
};

const closed = (n: number, by: IGithubSubject | null = null) =>
  fact(ISSUE, n, { kind: "closed", details: { reason: "completed", by } });
const reopened = (n: number) =>
  fact(ISSUE, n, { kind: "reopened", details: {} });
const renamed = (n: number, to: string) =>
  fact(ISSUE, n, { kind: "renamed", details: { from: "-", to } });
const label = (
  n: number,
  kind: "labeled" | "unlabeled",
  id: string,
  name = id,
) => fact(ISSUE, n, { kind, details: { id, name } });
const assignee = (n: number, kind: "assigned" | "unassigned", login: string) =>
  fact(ISSUE, n, { kind, details: { login } });
const milestone = (
  n: number,
  kind: "milestoned" | "demilestoned",
  title: string,
) => fact(ISSUE, n, { kind, details: { title } });
const parent = (
  n: number,
  kind: "parent-added" | "parent-removed",
  id: string,
) => fact(ISSUE, n, { kind, details: { parent: subject("issue", id) } });
const blocker = (
  n: number,
  kind: "blocker-added" | "blocker-removed",
  id: string,
) => fact(ISSUE, n, { kind, details: { blocker: subject("issue", id) } });
const referenced = (n: number, source: IGithubSubject, closes: boolean) =>
  fact(ISSUE, n, { kind: "referenced", details: { source, closes } });
const link = (n: number, kind: "linked" | "unlinked", source: IGithubSubject) =>
  fact(ISSUE, n, { kind, details: { source } });
const status = (n: number, id: string | null) =>
  fact(ISSUE, n, {
    kind: "status-changed",
    details: {
      status: id === null ? null : { id, name: `Status ${id}` },
      inferred: false,
    },
  });

const pr = (id: string) => subject("pull-request", id);

describe("TimelineMapper", () => {
  it("has no row for a timeline with no opening fact", () => {
    expect(mapper.toPersistence([])).toBeNull();
    expect(mapper.toPersistence([closed(2), renamed(3, "New")])).toBeNull();
    expect(
      mapper.toPersistence([fact(PULL, 2, { kind: "reopened", details: {} })]),
    ).toBeNull();
  });

  it("builds an issue from its opening", () => {
    expect(mapper.toPersistence([opened()])).toEqual({
      type: "issue",
      row: emptyIssue,
    });
  });

  it("takes the opening first, whatever its date", () => {
    expect(row([renamed(1, "New"), opened(2)])).toMatchObject({
      title: "New",
      openedAt: date(2),
    });
  });

  it("has the title of the latest rename", () => {
    expect(
      row([renamed(3, "Last"), opened(), renamed(2, "First")]),
    ).toMatchObject({ title: "Last" });
  });

  it("is closed, and open again when reopened", () => {
    expect(row([opened(), closed(2)])).toMatchObject({
      closedAt: date(2),
      closeReason: "completed",
    });
    expect(row([opened(), reopened(3), closed(2)])).toEqual(emptyIssue);
  });

  it("keeps the labels by id, with their latest name", () => {
    expect(
      row([
        opened(),
        label(3, "labeled", "1", "renamed"),
        label(2, "labeled", "1", "old"),
        label(2, "labeled", "2", "docs"),
        label(2, "labeled", "3", "gone"),
        label(4, "unlabeled", "3", "gone"),
      ]),
    ).toMatchObject({ labels: ["docs", "renamed"] });
  });

  it("keeps the assignees", () => {
    expect(
      row([
        opened(),
        assignee(2, "assigned", "zoe"),
        assignee(2, "assigned", "bob"),
        assignee(2, "assigned", "eve"),
        assignee(3, "unassigned", "eve"),
      ]),
    ).toMatchObject({ assignees: ["bob", "zoe"] });
  });

  it("leaves a milestone only when it is the removed one", () => {
    const facts = [
      opened(),
      milestone(2, "milestoned", "v1"),
      milestone(3, "demilestoned", "v1"),
      milestone(3, "milestoned", "v2"),
    ];

    expect(row(facts)).toMatchObject({ milestone: "v2" });
    expect(row([...facts, milestone(4, "demilestoned", "v1")])).toMatchObject({
      milestone: "v2",
    });
    expect(row([...facts, milestone(4, "demilestoned", "v2")])).toMatchObject({
      milestone: null,
    });
  });

  it("keeps the new parent of a change of parent in one second", () => {
    const facts = [
      opened(),
      parent(2, "parent-added", "1"),
      parent(3, "parent-removed", "1"),
      parent(3, "parent-added", "2"),
    ];

    expect(row(facts)).toMatchObject({ parent: "42/issue/2" });
    expect(row([...facts, parent(4, "parent-removed", "2")])).toMatchObject({
      parent: null,
    });
  });

  it("keeps the blockers", () => {
    expect(
      row([
        opened(),
        blocker(2, "blocker-added", "9"),
        blocker(2, "blocker-added", "8"),
        blocker(2, "blocker-added", "5"),
        blocker(3, "blocker-removed", "5"),
      ]),
    ).toMatchObject({ blockedBy: ["42/issue/8", "42/issue/9"] });
  });

  it("keeps the pull requests that close it, and every reference", () => {
    const commit = subject("commit", "abc");

    expect(
      row([
        opened(),
        referenced(2, pr("1"), true),
        referenced(2, pr("2"), false),
        referenced(2, commit, true),
        link(2, "linked", pr("3")),
        link(2, "linked", pr("4")),
        link(3, "unlinked", pr("4")),
        link(2, "linked", subject("issue", "5")),
        closed(4, pr("6")),
      ]),
    ).toMatchObject({
      pullRequests: [
        "42/pull-request/1",
        "42/pull-request/3",
        "42/pull-request/6",
      ],
      referencedBy: ["42/commit/abc", "42/pull-request/1", "42/pull-request/2"],
    });
  });

  it("has the latest status", () => {
    expect(row([opened(), status(3, "3"), status(2, "2")])).toMatchObject({
      statusId: "3",
      statusName: "Status 3",
    });
    expect(row([opened(), status(3, null), status(2, "2")])).toMatchObject({
      statusId: null,
      statusName: null,
    });
  });

  it("orders the facts of one second by their key", () => {
    const facts = [opened(), renamed(2, "b"), renamed(2, "a")];

    expect(row(facts)).toMatchObject({ title: "b" });
    expect(row([...facts].reverse())).toMatchObject({ title: "b" });
    expect(row([opened(), reopened(2), closed(2)])).toMatchObject({
      closedAt: null,
    });
  });

  it("does not depend on the order in which the facts were stored", () => {
    const facts = [
      opened(),
      renamed(2, "Second"),
      renamed(3, "Third"),
      closed(2, pr("6")),
      reopened(3),
      closed(4),
      label(2, "labeled", "1", "old"),
      label(3, "labeled", "1", "new"),
      assignee(2, "assigned", "bob"),
      assignee(2, "assigned", "ana"),
      blocker(2, "blocker-added", "9"),
      blocker(3, "blocker-removed", "9"),
      link(2, "linked", pr("3")),
      link(3, "unlinked", pr("3")),
      status(2, "2"),
      status(3, "3"),
    ];
    const stored = facts.map((each) => each.kind);
    const expected = row(facts);

    for (const permutation of [
      [...facts].reverse(),
      [...facts.slice(8), ...facts.slice(0, 8)],
      [
        ...facts.filter((_, index) => index % 2 === 1),
        ...facts.filter((_, index) => index % 2 === 0),
      ],
    ]) {
      expect(row(permutation)).toEqual(expected);
    }
    // The input is not sorted in place.
    expect(facts.map((each) => each.kind)).toEqual(stored);
  });

  it("builds a pull request, with its lines once it is merged", () => {
    const ready = fact(PULL, 2, { kind: "ready-for-review", details: {} });
    const merged = fact(PULL, 3, {
      kind: "merged",
      details: { sha: "abc", additions: 5, deletions: 2 },
    });

    expect(mapper.toPersistence([pullOpened()])).toEqual({
      type: "pull-request",
      row: emptyPull,
    });
    expect(row([merged, pullOpened(), ready])).toEqual({
      ...emptyPull,
      draft: false,
      closedAt: date(3),
      mergedAt: date(3),
      additions: 5,
      deletions: 2,
    });
    expect(
      row([
        pullOpened(),
        ready,
        fact(PULL, 3, { kind: "converted-to-draft", details: {} }),
        fact(PULL, 3, { kind: "closed", details: { reason: null, by: null } }),
        fact(PULL, 2, {
          kind: "referenced",
          details: { source: ISSUE, closes: false },
        }),
      ]),
    ).toEqual({
      ...emptyPull,
      closedAt: date(3),
      referencedBy: ["42/issue/7"],
    });
  });

  it("builds a commit", () => {
    const committed = (actor: IGithubFact["actor"]) =>
      fact(
        subject("commit", "abc"),
        2,
        {
          kind: "committed",
          details: {
            authorName: "Ana",
            parents: 2,
            additions: 5,
            deletions: 1,
          },
        },
        actor,
      );
    const expected = {
      id: "42/commit/abc",
      repositoryId: "42",
      sha: "abc",
      author: "ci",
      authorType: "bot",
      authorName: "Ana",
      committedAt: date(2),
      parents: 2,
      additions: 5,
      deletions: 1,
    };

    expect(
      mapper.toPersistence([committed({ login: "ci", type: "bot" })]),
    ).toEqual({ type: "commit", row: expected });
    expect(row([committed(null)])).toEqual({
      ...expected,
      author: null,
      authorType: null,
    });
  });

  it("builds a release", () => {
    expect(
      mapper.toPersistence([
        fact(subject("release", "90"), 2, {
          kind: "release-published",
          details: { tag: "v1", name: null, prerelease: true, url: "u/90" },
        }),
      ]),
    ).toEqual({
      type: "release",
      row: {
        id: "42/release/90",
        repositoryId: "42",
        tag: "v1",
        name: null,
        prerelease: true,
        url: "u/90",
        publishedAt: date(2),
      },
    });
  });

  it("builds a tag, which is where it was moved last", () => {
    const tag = (n: number, sha: string) =>
      fact(subject("tag", "release/v1"), n, {
        kind: "tag-created",
        details: { sha },
      });

    expect(mapper.toPersistence([tag(3, "bbb"), tag(2, "aaa")])).toEqual({
      type: "tag",
      row: {
        id: "42/tag/release/v1",
        repositoryId: "42",
        name: "release/v1",
        sha: "bbb",
        taggedAt: date(3),
      },
    });
  });
});
