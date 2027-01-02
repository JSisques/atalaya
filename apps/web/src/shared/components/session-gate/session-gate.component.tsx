import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useDependencies } from "@/core/dependencies/dependencies";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { SignIn } from "@/shared/components/sign-in/sign-in.component";

export interface ISessionGateProps {
  readonly children: ReactNode;
}

/** Shows the app only to a user who signed in. */
export function SessionGate({ children }: ISessionGateProps) {
  const { t } = useTranslation();
  const { session } = useDependencies();
  const status = useStore(session.store, (state) => state.status);
  const { error, retry, signingIn, ended } = useStore(session.activity);

  if (retry) {
    return <ErrorMessage error={error} onRetry={retry} />;
  }
  if (status === "signed-in") {
    return children;
  }
  // Not the sign in screen yet: there may be a session.
  if (status === "restoring" && !signingIn && error === undefined) {
    return <p role="status">{t("session.restoring")}</p>;
  }
  return (
    <SignIn
      error={error}
      signingIn={signingIn}
      ended={ended}
      onSignIn={() => void session.signIn()}
    />
  );
}
