import {
  Button,
  buttonVariants,
  Field,
  Select,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Skeleton,
} from "@jsisques/ui-kit";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { BoardCommentForm } from "@/contexts/board/components/board-comment-form/board-comment-form.component";
import { BoardIcon } from "@/contexts/board/components/board-icon/board-icon.component";
import { BoardIssueComments } from "@/contexts/board/components/board-issue-comments/board-issue-comments.component";
import { BoardIssueEditForm } from "@/contexts/board/components/board-issue-edit-form/board-issue-edit-form.component";
import { useBoardIssue } from "@/contexts/board/hooks/use-board-issue/use-board-issue.hook";
import { boardColumns } from "@/contexts/board/utils/board-columns/board-columns.util";

export interface IBoardIssueViewProps {
  /** The card of the issue. */
  readonly item: BoardItemRestResponseDto;
  /** The same move as the one of the card. */
  readonly onMove: (column: BoardItemRestResponseDto["column"]) => void;
}

const LINK = "underline-offset-4 hover:underline max-md:min-h-11 max-md:py-2.5";

/** What the panel of an issue has. It goes inside a `SheetContent`. */
export function BoardIssueView({ item, onMove }: IBoardIssueViewProps) {
  const { t } = useTranslation();
  const { data, error, refetch } = useBoardIssue(item.id);
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const columnSelect = useRef<HTMLSelectElement>(null);
  const title = data?.title ?? item.title;

  const stopEditing = () => {
    setEditing(false);
    editButton.current?.focus();
  };

  return (
    <>
      <SheetHeader className="flex-row items-center gap-1 border-b pr-14 pb-3 max-md:pr-16">
        <span className="flex-1 text-sm text-muted-foreground">
          {item.project} #{item.number}
        </span>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-my-1.5 max-md:h-11",
          })}
        >
          {t("board.issue.openOnGitHub")}
        </a>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-5 text-sm">
        <SheetTitle
          className={editing ? "sr-only" : "shrink-0 pr-0 wrap-anywhere"}
        >
          {title}
        </SheetTitle>
        <Field label={t("board.column.label")}>
          <Select
            ref={columnSelect}
            className="w-full max-md:h-11"
            value={item.column}
            onChange={(event) =>
              onMove(event.target.value as BoardItemRestResponseDto["column"])
            }
          >
            {boardColumns().map((column) => (
              <option key={column} value={column}>
                {t(`board.column.${column}`)}
              </option>
            ))}
          </Select>
        </Field>
        {error && <ErrorMessage error={error} onRetry={() => void refetch()} />}
        {!data && !error && (
          <div
            role="status"
            aria-label={t("board.issue.loading")}
            className="flex flex-col gap-2"
          >
            <Skeleton className="h-4" />
            <Skeleton className="h-4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}
        {data &&
          (editing ? (
            <BoardIssueEditForm
              id={item.id}
              title={data.title}
              description={data.description}
              onClose={stopEditing}
            />
          ) : (
            <section className="flex flex-col gap-2">
              <h3 className="font-semibold">{t("board.issue.description")}</h3>
              {data.description ? (
                <p className="wrap-anywhere whitespace-pre-wrap">
                  {data.description}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  {t("board.issue.noDescription")}
                </p>
              )}
            </section>
          ))}
        {item.pullRequests.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">{t("board.issue.pullRequests")}</h3>
            <ul>
              {item.pullRequests.map((pr) => (
                <li key={pr.url} className="flex items-center gap-2">
                  <BoardIcon name="pull-request" />
                  <a
                    href={pr.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-block ${LINK}`}
                  >
                    {pr.project !== item.project && `${pr.project} `}#
                    {pr.number} {t(`board.card.state.${pr.state}`)}
                    <span className="sr-only">
                      {t("board.card.pullRequestOnGitHub")}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {data && (
          <section className="flex shrink-0 flex-col gap-3.5">
            <h3 className="font-semibold">{t("board.issue.comments")}</h3>
            <BoardIssueComments
              comments={data.comments}
              commentCount={data.commentCount}
              url={item.url}
            />
            <BoardCommentForm id={item.id} />
          </section>
        )}
      </SheetBody>
      <SheetFooter className="justify-between border-t pt-3">
        {data && (
          <Button
            ref={editButton}
            variant="outline"
            className="max-md:h-11"
            onClick={() => setEditing(true)}
          >
            {t("board.issue.edit")}
          </Button>
        )}
        {item.column !== "done" && (
          <Button
            variant="outline"
            className="ml-auto max-md:h-11"
            onClick={() => {
              // This button goes away, and the focus would go with it.
              columnSelect.current?.focus();
              onMove("done");
            }}
          >
            {t("board.issue.complete")}
          </Button>
        )}
      </SheetFooter>
    </>
  );
}
