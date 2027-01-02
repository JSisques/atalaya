import { Badge, Select } from "@jsisques/ui-kit";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { BoardIcon } from "@/contexts/board/components/board-icon/board-icon.component";
import { boardColumns } from "@/contexts/board/utils/board-columns/board-columns.util";
import { cardDrag } from "@/contexts/board/utils/card-drag/card-drag.util";

export interface IBoardCardProps {
  readonly item: BoardItemRestResponseDto;
  readonly onMove: (column: BoardItemRestResponseDto["column"]) => void;
  /** The title of an issue was pressed. */
  readonly onOpen: () => void;
  /** The card whose select had the focus when its column changed. */
  readonly focused: RefObject<string | null>;
  /** The select cannot take the focus back, because its column is hidden. */
  readonly onHiddenFocus: () => void;
}

// On mobile, a link is a touch target of 44px.
const LINK = "underline-offset-4 hover:underline max-md:min-h-11 max-md:py-2.5";

export function BoardCard({
  item,
  onMove,
  onOpen,
  focused,
  onHiddenFocus,
}: IBoardCardProps) {
  const { t } = useTranslation();
  // The backlog is the flat list of the design, without a box around each one.
  const flat = item.column === "backlog";
  const pullRequest = item.type === "pull-request";
  const [dragged, setDragged] = useState(false);
  const select = useRef<HTMLSelectElement>(null);
  // A link would be dragged alone, and not its card.
  const linkDrag = pullRequest ? undefined : false;

  // In another column the card mounts again: its select gets the focus back.
  useLayoutEffect(() => {
    const element = select.current;
    if (!element) return;
    if (focused.current === item.id) {
      focused.current = null;
      element.focus();
      if (document.activeElement !== element) onHiddenFocus();
    }
    return () => {
      if (document.activeElement === element) focused.current = item.id;
    };
  }, [item.id, focused, onHiddenFocus]);

  return (
    <li
      draggable={!pullRequest}
      onDragStart={(event) => {
        cardDrag(event.dataTransfer).write(item.id);
        setDragged(true);
      }}
      onDragEnd={() => setDragged(false)}
      className={`flex flex-col items-start gap-1.5 wrap-anywhere ${flat ? "border-b px-1.5 py-2" : "rounded-lg border bg-card p-3"} ${pullRequest ? "" : "cursor-grab"} ${dragged ? "opacity-45" : ""}`}
    >
      <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Badge variant="secondary">{item.project}</Badge>#{item.number}
      </p>
      {pullRequest ? (
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`block font-medium ${LINK}`}
        >
          {item.title}
          <span className="sr-only">{t("board.card.pullRequestOnGitHub")}</span>
        </a>
      ) : (
        <button
          type="button"
          // How the board finds it, to give it the focus back.
          data-card={item.id}
          onClick={onOpen}
          className={`block cursor-pointer rounded-sm text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${LINK}`}
        >
          {item.title}
        </button>
      )}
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
            draggable={linkDrag}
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
      {!pullRequest && (
        <Select
          ref={select}
          className="-ml-1.5 h-7 w-auto border-0 bg-transparent ps-1.5 text-[13px] text-muted-foreground hover:bg-accent max-md:h-11 max-md:text-sm"
          aria-label={t("board.card.column", { title: item.title })}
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
      )}
    </li>
  );
}
