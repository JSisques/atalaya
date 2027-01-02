import { ApplicationException } from "@jsisques/ddd-kit/application";

/** Who signed in at GitHub is not the owner. */
export class AccountNotAllowedException extends ApplicationException<
  typeof AccountNotAllowedException.CODE
> {
  static readonly CODE = "ACCOUNT_NOT_ALLOWED";

  constructor() {
    super(
      AccountNotAllowedException.CODE,
      "Only the owner of Atalaya can sign in",
    );
  }
}
