import { ApplicationException } from "@jsisques/ddd-kit/application";

/** GitHub did not answer a sign in: the user may well be valid. */
export class ProviderUnavailableException extends ApplicationException<
  typeof ProviderUnavailableException.CODE
> {
  static readonly CODE = "PROVIDER_UNAVAILABLE";

  constructor(cause: unknown) {
    super(
      ProviderUnavailableException.CODE,
      "GitHub did not answer the sign in",
      { cause },
    );
  }
}
