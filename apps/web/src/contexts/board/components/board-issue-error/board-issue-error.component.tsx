import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { translateError } from "@jsisques/react-kit/i18n";
import { Alert } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";

export interface IBoardIssueErrorProps {
  readonly error: unknown;
  /** The request cannot be repeated safely: without an answer, say so. */
  readonly mayBeDone?: boolean;
}

// No connection, or an answer that is not one of the API, such as the one of a
// gateway.
const unanswered = (error: unknown) =>
  error instanceof ProblemDetailsError &&
  (error.status === 0 ||
    (error.code === "UNKNOWN_ERROR" &&
      (error.status < 400 || error.status >= 500)));

export function BoardIssueError({
  error,
  mayBeDone = false,
}: IBoardIssueErrorProps) {
  const { t } = useTranslation();

  return (
    <Alert
      role="alert"
      variant="destructive"
      title={
        mayBeDone && unanswered(error)
          ? t("GITHUB_ISSUE_UNCONFIRMED", { ns: "errors" })
          : translateError(t, error)
      }
    />
  );
}
