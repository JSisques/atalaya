import { type DragEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import {
  BoardCard,
  type IBoardCardProps,
} from "@/contexts/board/components/board-card/board-card.component";
import { BoardIcon } from "@/contexts/board/components/board-icon/board-icon.component";
import { cardDrag } from "@/contexts/board/utils/card-drag/card-drag.util";

export interface IBoardColumnProps extends Pick<
  IBoardCardProps,
  "focused" | "onHiddenFocus"
> {
  readonly column: BoardItemRestResponseDto["column"];
  readonly items: readonly BoardItemRestResponseDto[];
  /** On mobile there is only one column at a time. */
  readonly shownOnMobile: boolean;
  readonly onMove: (
    item: BoardItemRestResponseDto,
    column: BoardItemRestResponseDto["column"],
  ) => void;
  readonly onOpen: (item: BoardItemRestResponseDto) => void;
  /** A card was dropped here: it is the `id` of the card. */
  readonly onDropCard: (id: string) => void;
}

export function BoardColumn({
  column,
  items,
  shownOnMobile,
  onMove,
  onOpen,
  onDropCard,
  focused,
  onHiddenFocus,
}: IBoardColumnProps) {
  const { t } = useTranslation();
  const heading = useId();
  const backlog = column === "backlog";
  const [over, setOver] = useState(false);
  const isCard = (event: DragEvent) => cardDrag(event.dataTransfer).isCard();

  return (
    // From 768px the column scrolls. The keyboard reaches it through its titles.
    <section
      aria-labelledby={heading}
      onDragOver={(event) => {
        if (!isCard(event)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOver(false);
        }
      }}
      onDrop={(event) => {
        if (!isCard(event)) return;
        event.preventDefault();
        setOver(false);
        onDropCard(cardDrag(event.dataTransfer).read());
      }}
      // `relative` keeps the hidden texts of the links inside the scroll.
      className={`relative flex flex-col md:min-h-0 md:overflow-y-auto md:px-2 md:pb-2 ${backlog ? "md:w-60 md:shrink-0 md:border-r xl:w-70" : "md:min-w-55 md:flex-1"} ${shownOnMobile ? "" : "max-md:hidden"} ${over ? "bg-accent/50 outline-2 -outline-offset-2 outline-input outline-dashed" : ""}`}
    >
      {/* On mobile the chosen radio already says which column it is. */}
      <h2
        id={heading}
        className="sticky top-0 z-10 flex items-center gap-2 bg-background px-1 py-2 text-sm font-semibold max-md:sr-only"
      >
        <BoardIcon name={column} />
        {t(`board.column.${column}`)}{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          {items.length}
        </span>
      </h2>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm font-medium">
          {t("board.emptyColumn")}
        </p>
      ) : (
        <ul className={`flex flex-col text-sm ${backlog ? "" : "gap-2"}`}>
          {items.map((item) => (
            <BoardCard
              key={item.id}
              item={item}
              onMove={(to) => onMove(item, to)}
              onOpen={() => onOpen(item)}
              focused={focused}
              onHiddenFocus={onHiddenFocus}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
