import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubRateLimitedProps {
  /** When GitHub takes requests again. */
  retryAt: Date;
}

export class GithubRateLimitedException extends DomainException {
  readonly retryAt: Date;

  constructor(props: IGithubRateLimitedProps) {
    super("GITHUB_RATE_LIMITED", "GitHub allows no more requests for now");
    this.retryAt = props.retryAt;
  }
}
