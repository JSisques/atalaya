import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubIssueFailedProps {
  /** Never with a token or a text of the user. */
  cause: unknown;
}

export class GithubIssueFailedException extends DomainException {
  constructor(props: IGithubIssueFailedProps) {
    super("GITHUB_ISSUE_FAILED", "The request to GitHub failed", {
      cause: props.cause,
    });
  }
}
