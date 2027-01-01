import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IGithubAppNotConnectedProps {
  reason: string;
}

export class GithubAppNotConnectedException extends DomainException {
  constructor(props: IGithubAppNotConnectedProps) {
    super(
      "GITHUB_APP_NOT_CONNECTED",
      "The Atalaya App is not connected to GitHub",
      // An error, because the logs only write the causes that are one.
      { cause: new Error(props.reason) },
    );
  }
}
