import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import type {
  IGithubFact,
  IGithubFactChange,
  IGithubSubject,
} from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { FactKeyValueObject } from "./fact-key.vo";

const at = "2026-01-02T03:04:05.000Z";
const other: IGithubSubject = {
  repositoryId: "42",
  type: "pull-request",
  id: "9",
};

const keyOf = (change: IGithubFactChange, happenedAt = at): string =>
  FactKeyValueObject.of({
    ...change,
    subject: { repositoryId: "42", type: "issue", id: "7" },
    happenedAt,
    actor: null,
  } as IGithubFact).value;

describe("FactKeyValueObject", () => {
  it.each<[IGithubFactChange, string]>([
    [
      { kind: "issue-opened", details: { title: "t", url: "u" } },
      "issue-opened",
    ],
    [
      {
        kind: "pull-request-opened",
        details: {
          title: "t",
          url: "u",
          draft: false,
          baseBranch: "main",
          headBranch: "x",
        },
      },
      "pull-request-opened",
    ],
    [
      { kind: "merged", details: { sha: "a", additions: 1, deletions: 2 } },
      "merged",
    ],
    [
      {
        kind: "committed",
        details: {
          authorName: null,
          parents: 1,
          additions: 1,
          deletions: 2,
        },
      },
      "committed",
    ],
    [
      {
        kind: "release-published",
        details: { tag: "v1", name: null, prerelease: false, url: "u" },
      },
      "release-published",
    ],
    [{ kind: "tag-created", details: { sha: "abc" } }, "tag-created:abc"],
    [
      { kind: "referenced", details: { source: other, closes: true } },
      "referenced:42/pull-request/9",
    ],
    [{ kind: "closed", details: { reason: null, by: null } }, `closed:${at}`],
    [{ kind: "reopened", details: {} }, `reopened:${at}`],
    [{ kind: "ready-for-review", details: {} }, `ready-for-review:${at}`],
    [{ kind: "converted-to-draft", details: {} }, `converted-to-draft:${at}`],
    [{ kind: "renamed", details: { from: "a", to: "b" } }, `renamed:${at}:b`],
    [
      { kind: "labeled", details: { id: "L1", name: "bug" } },
      `labeled:${at}:L1`,
    ],
    [
      { kind: "unlabeled", details: { id: "L1", name: "bug" } },
      `unlabeled:${at}:L1`,
    ],
    [{ kind: "assigned", details: { login: "ana" } }, `assigned:${at}:ana`],
    [{ kind: "unassigned", details: { login: "ana" } }, `unassigned:${at}:ana`],
    [{ kind: "milestoned", details: { title: "v1" } }, `milestoned:${at}:v1`],
    [
      { kind: "demilestoned", details: { title: "v1" } },
      `demilestoned:${at}:v1`,
    ],
    [
      { kind: "parent-added", details: { parent: other } },
      `parent-added:${at}:42/pull-request/9`,
    ],
    [
      { kind: "parent-removed", details: { parent: other } },
      `parent-removed:${at}:42/pull-request/9`,
    ],
    [
      { kind: "blocker-added", details: { blocker: other } },
      `blocker-added:${at}:42/pull-request/9`,
    ],
    [
      { kind: "blocker-removed", details: { blocker: other } },
      `blocker-removed:${at}:42/pull-request/9`,
    ],
    [
      { kind: "linked", details: { source: other } },
      `linked:${at}:42/pull-request/9`,
    ],
    [
      { kind: "unlinked", details: { source: other } },
      `unlinked:${at}:42/pull-request/9`,
    ],
    [
      {
        kind: "status-changed",
        details: { status: { id: "0", name: "Backlog" }, inferred: true },
      },
      `status-changed:${at}:0`,
    ],
    [
      { kind: "status-changed", details: { status: null, inferred: false } },
      `status-changed:${at}:none`,
    ],
  ])("builds the key of %j", (change, key) => {
    expect(keyOf(change)).toBe(key);
  });

  it.each([
    "2026-01-02T03:04:05Z",
    "2026-01-02T05:04:05+02:00",
    "2026-01-02T03:04:05.000+00:00",
  ])("gives the same key to the same instant written as %s", (happenedAt) => {
    expect(keyOf({ kind: "reopened", details: {} }, happenedAt)).toBe(
      `reopened:${at}`,
    );
  });

  it("rejects an empty key", () => {
    expect(() => new FactKeyValueObject("")).toThrow(InvalidStringException);
  });
});
