import { StringValueObject } from "@jsisques/ddd-kit/domain";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

/**
 * Identifies a fact inside its timeline. It is built from the history of GitHub,
 * never from a webhook: their dates differ by some seconds. Changing it stores
 * old facts again.
 */
export class FactKeyValueObject extends StringValueObject {
  declare protected readonly brand: typeof FactKeyValueObject;

  constructor(value: string) {
    super(value, { minLength: 1 });
  }

  static of(fact: IGithubFact): FactKeyValueObject {
    // The sources write the same instant in different formats.
    const at = () => new Date(fact.happenedAt).toISOString();
    const subject = TimelineIdValueObject.of;

    switch (fact.kind) {
      case "issue-opened":
      case "pull-request-opened":
      case "merged":
      case "committed":
      case "release-published":
        return new FactKeyValueObject(fact.kind);
      case "tag-created":
        return new FactKeyValueObject(`${fact.kind}:${fact.details.sha}`);
      // No date: GitHub records each source once.
      case "referenced":
        return new FactKeyValueObject(
          `${fact.kind}:${subject(fact.details.source).value}`,
        );
      case "closed":
      case "reopened":
      case "ready-for-review":
      case "converted-to-draft":
        return new FactKeyValueObject(`${fact.kind}:${at()}`);
      case "status-changed":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${fact.details.status?.id ?? "none"}`,
        );
      // Several of these can happen in one second.
      case "renamed":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${fact.details.to}`,
        );
      case "labeled":
      case "unlabeled":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${fact.details.id}`,
        );
      case "assigned":
      case "unassigned":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${fact.details.login}`,
        );
      case "milestoned":
      case "demilestoned":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${fact.details.title}`,
        );
      case "parent-added":
      case "parent-removed":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${subject(fact.details.parent).value}`,
        );
      case "blocker-added":
      case "blocker-removed":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${subject(fact.details.blocker).value}`,
        );
      case "linked":
      case "unlinked":
        return new FactKeyValueObject(
          `${fact.kind}:${at()}:${subject(fact.details.source).value}`,
        );
    }
  }
}
