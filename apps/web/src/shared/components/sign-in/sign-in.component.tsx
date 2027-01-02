import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { translateError } from "@jsisques/react-kit/i18n";
import { Alert, Button } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";

export interface ISignInProps {
  /** Why the last sign in failed. */
  readonly error?: unknown;
  readonly signingIn?: boolean | undefined;
  /** The session that was open ended. */
  readonly ended?: boolean | undefined;
  readonly onSignIn: () => void;
}

// A finger needs a bigger target than a pointer.
const TARGET = "min-h-11 md:min-h-9";

export function SignIn({ error, signingIn, ended, onSignIn }: ISignInProps) {
  const { t } = useTranslation();
  const code = error instanceof ProblemDetailsError ? error.code : undefined;
  const otherAccount = code === "ACCOUNT_NOT_ALLOWED";

  function message() {
    if (otherAccount) {
      return (
        <Alert
          role="alert"
          variant="destructive"
          className="text-left"
          title={t("signIn.notAllowed.title")}
          description={t("signIn.notAllowed.description")}
          action={
            <Button variant="outline" className={TARGET} onClick={onSignIn}>
              {t("signIn.notAllowed.action")}
            </Button>
          }
        />
      );
    }
    if (code === "PROVIDER_UNAVAILABLE") {
      return (
        <Alert
          role="alert"
          variant="destructive"
          className="text-left"
          title={t("signIn.unavailable.title")}
          description={t("signIn.unavailable.description")}
        />
      );
    }
    if (error !== undefined) {
      return (
        <Alert
          role="alert"
          variant="destructive"
          className="text-left"
          title={translateError(t, error)}
        />
      );
    }
    if (ended) {
      return (
        <Alert
          role="alert"
          variant="warning"
          className="text-left"
          title={t("signIn.ended.title")}
          description={t("signIn.ended.description")}
        />
      );
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-4 text-center">
      <h1 className="text-2xl font-semibold">{t("app.name")}</h1>
      <p className="text-sm text-muted-foreground">{t("signIn.tagline")}</p>
      {message()}
      {!otherAccount && (
        <Button
          className={`w-full ${TARGET}`}
          loading={signingIn}
          onClick={onSignIn}
        >
          {t("session.signIn")}
        </Button>
      )}
      <span role="status" className="sr-only">
        {signingIn ? t("session.signingIn") : ""}
      </span>
    </div>
  );
}
