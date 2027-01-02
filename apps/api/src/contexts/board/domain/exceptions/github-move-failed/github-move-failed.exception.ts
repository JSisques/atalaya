import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubMoveFailedProps {
  /** Never with a token. */
  cause: unknown;
}

export class GithubMoveFailedException extends DomainException {
  constructor(props: IGithubMoveFailedProps) {
    super("GITHUB_MOVE_FAILED", "GitHub did not answer the move", {
      cause: props.cause,
    });
  }
}
