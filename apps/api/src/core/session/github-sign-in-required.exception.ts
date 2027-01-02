import { ApplicationException } from "@jsisques/ddd-kit/application";

/** There is no token of the owner that GitHub takes: only a sign in gives one. */
export class GithubSignInRequiredException extends ApplicationException<
  typeof GithubSignInRequiredException.CODE
> {
  static readonly CODE = "GITHUB_SIGN_IN_REQUIRED";

  constructor(cause?: unknown) {
    super(
      GithubSignInRequiredException.CODE,
      "Sign in with GitHub again to write to it",
      { cause },
    );
  }
}
