import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubIssueRejectedProps {
  /** Never with a text of the user, nor with an answer of GitHub. */
  reason: string;
}

export class GithubIssueRejectedException extends DomainException {
  constructor(props: IGithubIssueRejectedProps) {
    super("GITHUB_ISSUE_REJECTED", "GitHub rejected the request", {
      cause: new Error(props.reason),
    });
  }
}
