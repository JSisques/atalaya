import { useTranslation } from "react-i18next";
import type { BoardIssueCommentRestResponseDto } from "@/core/api/api.types";

export interface IBoardIssueCommentsProps {
  /** The last ones of the issue. */
  readonly comments: readonly BoardIssueCommentRestResponseDto[];
  /** How many the issue has. */
  readonly commentCount: number;
  /** The issue in GitHub. */
  readonly url: string;
}

export function BoardIssueComments({
  comments,
  commentCount,
  url,
}: IBoardIssueCommentsProps) {
  const { t, i18n } = useTranslation();

  return (
    <>
      {commentCount > comments.length && (
        <p className="text-muted-foreground">
          {t("board.issue.lastComments", {
            shown: comments.length,
            total: commentCount,
          })}{" "}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block underline underline-offset-4 max-md:min-h-11 max-md:py-2.5"
          >
            {t("board.issue.allComments")}
          </a>
        </p>
      )}
      {comments.length === 0 ? (
        <p className="text-muted-foreground">{t("board.issue.noComments")}</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {comments.map(({ id, author, body, createdAt }) => (
            <li key={id}>
              <p>
                <span className="font-semibold">
                  {author ?? t("board.issue.deletedAccount")}
                </span>{" "}
                <time dateTime={createdAt} className="text-muted-foreground">
                  {new Date(createdAt).toLocaleDateString(
                    i18n.resolvedLanguage,
                    { dateStyle: "medium" },
                  )}
                </time>
              </p>
              <p className="wrap-anywhere whitespace-pre-wrap">{body}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
