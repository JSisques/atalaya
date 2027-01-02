import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubMoveRejectedProps {
  reason: string;
}

export class GithubMoveRejectedException extends DomainException {
  constructor(props: IGithubMoveRejectedProps) {
    super("GITHUB_MOVE_REJECTED", "GitHub rejected the move", {
      cause: new Error(props.reason),
    });
  }
}
