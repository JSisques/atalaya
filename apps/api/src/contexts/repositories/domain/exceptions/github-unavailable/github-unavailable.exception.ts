import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubUnavailableProps {
  /** Never with the key or a token. */
  cause: unknown;
}

export class GithubUnavailableException extends DomainException {
  constructor(props: IGithubUnavailableProps) {
    super("GITHUB_UNAVAILABLE", "GitHub is not available", {
      cause: props.cause,
    });
  }
}
