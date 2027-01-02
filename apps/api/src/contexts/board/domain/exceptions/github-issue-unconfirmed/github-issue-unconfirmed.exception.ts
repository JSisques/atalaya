import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubIssueUnconfirmedProps {
  /** Never with a token or a text of the user. */
  cause: unknown;
}

/** GitHub may have done it, so sending it again may do it twice. */
export class GithubIssueUnconfirmedException extends DomainException {
  constructor(props: IGithubIssueUnconfirmedProps) {
    super(
      "GITHUB_ISSUE_UNCONFIRMED",
      "GitHub may have done it: look there before you try again",
      { cause: props.cause },
    );
  }
}
