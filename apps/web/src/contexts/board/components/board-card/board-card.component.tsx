import { Badge } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { BoardIcon } from "@/contexts/board/components/board-icon/board-icon.component";

export interface IBoardCardProps {
  readonly item: BoardItemRestResponseDto;
}

// On mobile, a link is a touch target of 44px.
const LINK = "underline-offset-4 hover:underline max-md:min-h-11 max-md:py-2.5";

export function BoardCard({ item }: IBoardCardProps) {
  const { t } = useTranslation();
  // The backlog is the flat list of the design, without a box around each one.
  const flat = item.column === "backlog";
  const pullRequest = item.type === "pull-request";

  return (
    <li
      className={`flex flex-col items-start gap-1.5 wrap-anywhere ${flat ? "border-b px-1.5 py-2" : "rounded-lg border bg-card p-3"}`}
    >
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Badge variant="secondary">{item.project}</Badge>#{item.number}
      </p>
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className={`block font-medium ${LINK}`}
      >
        {item.title}
        <span className="sr-only">
          {t(`board.card.${pullRequest ? "pullRequest" : "issue"}OnGitHub`)}
        </span>
      </a>
      {item.pullRequests.map((pr) => (
        <p
          key={pr.url}
          className="flex items-center gap-1.5 text-[13px] text-muted-foreground"
        >
          <BoardIcon name="pull-request" />
          <a
            href={pr.url}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-block ${LINK}`}
          >
            {pr.project !== item.project && `${pr.project} `}#{pr.number}{" "}
            {t(`board.card.state.${pr.state}`)}
            <span className="sr-only">
              {t("board.card.pullRequestOnGitHub")}
            </span>
          </a>
        </p>
      ))}
      {pullRequest && (
        <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <BoardIcon name="pull-request" />
          {t(`board.card.${item.draft ? "ownDraft" : "own"}`)}
        </p>
      )}
      {flat && (
        <p className="text-[13px] text-muted-foreground">
          {item.status ?? t("board.card.noStatus")}
        </p>
      )}
      {(item.closeReason === "not-planned" ||
        item.closeReason === "duplicate") && (
        <Badge variant="outline">
          {t(`board.card.closed.${item.closeReason}`)}
        </Badge>
      )}
    </li>
  );
}
