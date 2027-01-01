/** What a timeline is about. Each one is a stream of the event log. */
export type IGithubSubjectType =
  "issue" | "pull-request" | "commit" | "release" | "tag";

export interface IGithubSubject {
  /** The numeric id of the repository in GitHub, as text. */
  repositoryId: string;
  type: IGithubSubjectType;
  /** The number of an issue or a pull request, the sha of a commit, the id of a release or the name of a tag. */
  id: string;
}

export interface IGithubActor {
  /** With no `[bot]` at the end, which only the REST API adds. */
  login: string;
  type: "user" | "bot" | "other";
}

/** What happened, as the history of GitHub gives it: its webhooks have less. */
export type IGithubFactChange =
  | { kind: "issue-opened"; details: { title: string; url: string } }
  | {
      kind: "pull-request-opened";
      details: {
        title: string;
        url: string;
        draft: boolean;
        baseBranch: string;
        headBranch: string;
      };
    }
  | {
      kind: "closed";
      details: {
        reason: "completed" | "not-planned" | "duplicate" | null;
        /** The pull request or the commit that closed it. */
        by: IGithubSubject | null;
      };
    }
  | { kind: "reopened"; details: Record<string, never> }
  | {
      kind: "merged";
      details: { sha: string | null; additions: number; deletions: number };
    }
  | { kind: "ready-for-review"; details: Record<string, never> }
  | { kind: "converted-to-draft"; details: Record<string, never> }
  | { kind: "renamed"; details: { from: string; to: string } }
  | {
      kind: "status-changed";
      details: {
        /** The id is the one of REST and of the webhooks. */
        status: { id: string; name: string } | null;
        /**
         * Deduced from the current status: `happenedAt` is when it was read,
         * and `actor` is null.
         */
        inferred: boolean;
      };
    }
  | { kind: "labeled" | "unlabeled"; details: { id: string; name: string } }
  | { kind: "assigned" | "unassigned"; details: { login: string } }
  | { kind: "milestoned" | "demilestoned"; details: { title: string } }
  | {
      kind: "parent-added" | "parent-removed";
      details: { parent: IGithubSubject };
    }
  | {
      kind: "blocker-added" | "blocker-removed";
      details: { blocker: IGithubSubject };
    }
  | {
      kind: "referenced";
      /** `closes` is true when merging the source closes the subject. */
      details: { source: IGithubSubject; closes: boolean };
    }
  | {
      /** A link that someone made by hand. */
      kind: "linked" | "unlinked";
      details: { source: IGithubSubject };
    }
  | {
      kind: "committed";
      details: {
        authorName: string | null;
        /** More than one in a merge. */
        parents: number;
        additions: number;
        deletions: number;
      };
    }
  | {
      kind: "release-published";
      details: {
        tag: string;
        name: string | null;
        prerelease: boolean;
        url: string;
      };
    }
  | {
      kind: "tag-created";
      /** The object of the tag: itself when it is annotated, else its commit. */
      details: { sha: string };
    };

/** Something that happened in GitHub. */
export type IGithubFact = IGithubFactChange & {
  subject: IGithubSubject;
  /** When it happened in GitHub, in ISO 8601 and UTC. */
  happenedAt: string;
  /** Null when GitHub does not say it, such as for a deleted account. */
  actor: IGithubActor | null;
};
