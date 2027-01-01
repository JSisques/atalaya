import type { InferEntity } from "@mikro-orm/core";
import { Injectable } from "@nestjs/common";
import type {
  IGithubFact,
  IGithubSubject,
} from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import type { IFactObservedPrimitives } from "@/contexts/history/domain/primitives/fact-observed/fact-observed.primitives";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import type { CommitEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/commit/commit.entity";
import type { IssueEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/issue/issue.entity";
import type { PullRequestEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/pull-request/pull-request.entity";
import type { ReleaseEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/release/release.entity";
import type { TagEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/tag/tag.entity";

export type ITimelineRow =
  | { type: "issue"; row: InferEntity<typeof IssueEntity> }
  | { type: "pull-request"; row: InferEntity<typeof PullRequestEntity> }
  | { type: "commit"; row: InferEntity<typeof CommitEntity> }
  | { type: "release"; row: InferEntity<typeof ReleaseEntity> }
  | { type: "tag"; row: InferEntity<typeof TagEntity> };

type IStoredFact = IGithubFact & IFactObservedPrimitives;

/** The fact without which a timeline has no row. */
const OPENINGS = {
  issue: "issue-opened",
  "pull-request": "pull-request-opened",
  commit: "committed",
  release: "release-published",
  tag: "tag-created",
} as const;

const idOf = (subject: IGithubSubject) =>
  TimelineIdValueObject.of(subject).value;

const dateOrNull = (date: string | null) => (date ? new Date(date) : null);

@Injectable()
export class TimelineMapper {
  /**
   * The row of a timeline, from all its facts. They are sorted by when they
   * happened, so the order in which they were stored does not change it. Null
   * while the opening is not stored.
   */
  toPersistence(facts: readonly IStoredFact[]): ITimelineRow | null {
    // Not `localeCompare`, which depends on the locale of the machine.
    const sorted = [...facts].sort(
      (a, b) =>
        Date.parse(a.happenedAt) - Date.parse(b.happenedAt) ||
        (a.key < b.key ? -1 : 1),
    );
    // The last one: a tag that moved is created again.
    const opening = sorted
      .filter((fact) => fact.kind === OPENINGS[fact.subject.type])
      .at(-1);
    if (!opening) return null;
    const { subject, actor, happenedAt } = opening;
    const identity = {
      id: idOf(subject),
      repositoryId: subject.repositoryId,
    };

    switch (opening.kind) {
      case "issue-opened": {
        const state = this.stateOf(sorted, opening.details.title);
        return {
          type: "issue",
          row: {
            ...identity,
            number: Number(subject.id),
            title: state.title,
            url: opening.details.url,
            author: actor?.login ?? null,
            openedAt: new Date(happenedAt),
            closedAt: dateOrNull(state.closedAt),
            closeReason: state.closeReason,
            statusId: state.status?.id ?? null,
            statusName: state.status?.name ?? null,
            milestone: state.milestone,
            labels: [...state.labels.values()].sort(),
            assignees: [...state.assignees].sort(),
            parent: state.parent,
            blockedBy: [...state.blockedBy].sort(),
            pullRequests: [...state.pullRequests].sort(),
            referencedBy: [...state.referencedBy].sort(),
          },
        };
      }
      case "pull-request-opened": {
        const state = this.stateOf(
          sorted,
          opening.details.title,
          opening.details.draft,
        );
        return {
          type: "pull-request",
          row: {
            ...identity,
            number: Number(subject.id),
            title: state.title,
            url: opening.details.url,
            author: actor?.login ?? null,
            openedAt: new Date(happenedAt),
            draft: state.draft,
            baseBranch: opening.details.baseBranch,
            headBranch: opening.details.headBranch,
            closedAt: dateOrNull(state.closedAt),
            mergedAt: dateOrNull(state.mergedAt),
            additions: state.additions,
            deletions: state.deletions,
            milestone: state.milestone,
            labels: [...state.labels.values()].sort(),
            assignees: [...state.assignees].sort(),
            referencedBy: [...state.referencedBy].sort(),
          },
        };
      }
      case "committed":
        return {
          type: "commit",
          row: {
            ...identity,
            sha: subject.id,
            author: actor?.login ?? null,
            authorType: actor?.type ?? null,
            authorName: opening.details.authorName,
            committedAt: new Date(happenedAt),
            parents: opening.details.parents,
            additions: opening.details.additions,
            deletions: opening.details.deletions,
          },
        };
      case "release-published":
        return {
          type: "release",
          row: {
            ...identity,
            tag: opening.details.tag,
            name: opening.details.name,
            prerelease: opening.details.prerelease,
            url: opening.details.url,
            publishedAt: new Date(happenedAt),
          },
        };
      case "tag-created":
        return {
          type: "tag",
          row: {
            ...identity,
            name: subject.id,
            sha: opening.details.sha,
            taggedAt: new Date(happenedAt),
          },
        };
      default:
        return null;
    }
  }

  /** What an issue or a pull request is after all its facts. */
  private stateOf(
    sorted: readonly IStoredFact[],
    openingTitle: string,
    openingDraft = false,
  ) {
    const state = {
      title: openingTitle,
      draft: openingDraft,
      closedAt: null as string | null,
      closeReason: null as string | null,
      mergedAt: null as string | null,
      additions: null as number | null,
      deletions: null as number | null,
      status: null as { id: string; name: string } | null,
      milestone: null as string | null,
      parent: null as string | null,
      /** The name of each label, by its id. */
      labels: new Map<string, string>(),
      assignees: new Set<string>(),
      blockedBy: new Set<string>(),
      pullRequests: new Set<string>(),
      referencedBy: new Set<string>(),
    };
    const addPullRequest = (source: IGithubSubject) => {
      if (source.type === "pull-request") state.pullRequests.add(idOf(source));
    };

    for (const fact of sorted) {
      switch (fact.kind) {
        case "renamed":
          state.title = fact.details.to;
          break;
        case "closed":
          state.closedAt = fact.happenedAt;
          state.closeReason = fact.details.reason;
          if (fact.details.by) addPullRequest(fact.details.by);
          break;
        case "reopened":
          state.closedAt = null;
          state.closeReason = null;
          break;
        case "merged":
          state.mergedAt = fact.happenedAt;
          state.closedAt = fact.happenedAt;
          state.additions = fact.details.additions;
          state.deletions = fact.details.deletions;
          break;
        case "ready-for-review":
          state.draft = false;
          break;
        case "converted-to-draft":
          state.draft = true;
          break;
        case "status-changed":
          state.status = fact.details.status;
          break;
        case "labeled":
          state.labels.set(fact.details.id, fact.details.name);
          break;
        case "unlabeled":
          state.labels.delete(fact.details.id);
          break;
        case "assigned":
          state.assignees.add(fact.details.login);
          break;
        case "unassigned":
          state.assignees.delete(fact.details.login);
          break;
        case "milestoned":
          state.milestone = fact.details.title;
          break;
        case "demilestoned":
          if (state.milestone === fact.details.title) state.milestone = null;
          break;
        case "parent-added":
          state.parent = idOf(fact.details.parent);
          break;
        // A change of parent in one second sorts the new one before this.
        case "parent-removed":
          if (state.parent === idOf(fact.details.parent)) state.parent = null;
          break;
        case "blocker-added":
          state.blockedBy.add(idOf(fact.details.blocker));
          break;
        case "blocker-removed":
          state.blockedBy.delete(idOf(fact.details.blocker));
          break;
        case "referenced":
          state.referencedBy.add(idOf(fact.details.source));
          if (fact.details.closes) addPullRequest(fact.details.source);
          break;
        case "linked":
          addPullRequest(fact.details.source);
          break;
        case "unlinked":
          state.pullRequests.delete(idOf(fact.details.source));
          break;
      }
    }
    return state;
  }
}
