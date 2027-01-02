import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { useListState, useTextFilter } from "@jsisques/react-kit/list-state";
import {
  Button,
  buttonVariants,
  Checkbox,
  Empty,
  Input,
  Select,
  Skeleton,
} from "@jsisques/ui-kit";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { useListUrl } from "@/shared/hooks/use-list-url/use-list-url.hook";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { BoardColumn } from "@/contexts/board/components/board-column/board-column.component";
import { BoardIssueNew } from "@/contexts/board/components/board-issue-new/board-issue-new.component";
import { BoardIssuePanel } from "@/contexts/board/components/board-issue-panel/board-issue-panel.component";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { useBoardMove } from "@/contexts/board/hooks/use-board-move/use-board-move.hook";
import { boardColumns } from "@/contexts/board/utils/board-columns/board-columns.util";

// `pageSize` is required by the list state. The board has no pages.
const LIST_OPTIONS = {
  fields: new FilterFieldRegistry({
    text: ["contains"],
    project: ["eq"],
    notPlanned: ["eq"],
  }),
  defaultPageSize: 20,
};

const isNotPlanned = ({ closeReason }: BoardItemRestResponseDto) =>
  closeReason === "not-planned" || closeReason === "duplicate";

export function BoardScreen() {
  const { t } = useTranslation();
  const { data, error, refetch } = useBoard();
  const list = useListState(useListUrl(), LIST_OPTIONS);
  const [text, setText] = useTextFilter(list, "text");
  const [mobileColumn, setMobileColumn] =
    useState<BoardItemRestResponseDto["column"]>("in-progress");
  const searchInput = useRef<HTMLInputElement>(null);
  const move = useBoardMove();
  const [openId, setOpenId] = useState<string>();
  // Read when the panel closes, which is after `openId` is empty.
  const openedId = useRef<string>(undefined);
  const focusedCard = useRef<string>(null);
  const chosenColumn = useRef<HTMLInputElement>(null);
  const focusChosenColumn = useCallback(
    () => chosenColumn.current?.focus(),
    [],
  );

  const valueOf = (field: string) => {
    const filter = list.requestedCriteria.filters.find(
      (item) => item.field === field,
    );
    return typeof filter?.value === "string" ? filter.value : "";
  };
  const project = valueOf("project");
  const notPlanned = valueOf("notPlanned") === "true";
  const filtered = text !== "" || project !== "" || notPlanned;

  const choose = (field: string, value: string) => {
    if (value) list.setFilter({ field, operator: "eq", value });
    else list.removeFilter({ field, operator: "eq" });
  };
  const clear = () => {
    // Also the text, which may not be in the URL yet.
    setText("");
    list.setFilters([]);
    searchInput.current?.focus();
  };

  const moveCard = (
    item: BoardItemRestResponseDto,
    column: BoardItemRestResponseDto["column"],
  ) => {
    if (item.column !== column) move.mutate({ item, column });
  };

  const openItem = data?.items.find((item) => item.id === openId);
  // Its card left the board, and the panel does not open alone if it returns.
  if (openId && data && !openItem) setOpenId(undefined);

  const open = (item: BoardItemRestResponseDto) => {
    openedId.current = item.id;
    setOpenId(item.id);
  };
  // The title of the card, which may be a new element in another column.
  const closedFocus = () => {
    const title = document.querySelector<HTMLElement>(
      `[data-card="${openedId.current}"]`,
    );
    title?.focus();
    // On mobile, its column may be hidden.
    return title && document.activeElement !== title
      ? chosenColumn.current
      : title;
  };

  const body = () => {
    if (error) {
      return <ErrorMessage error={error} onRetry={() => void refetch()} />;
    }
    if (!data) {
      return (
        <div
          role="status"
          aria-label={t("board.loading")}
          className="grid gap-4 md:grid-cols-4"
        >
          {boardColumns().map((column) => (
            <div key={column} className="flex flex-col gap-2">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="h-22" />
              ))}
            </div>
          ))}
        </div>
      );
    }
    if (data.items.length === 0) {
      return (
        <Empty
          title={t("board.empty.title")}
          description={t("board.empty.description")}
          action={
            <Link
              to="/settings/repositories"
              className={buttonVariants({
                variant: "outline",
                className: "max-md:h-11",
              })}
            >
              {t("board.empty.action")}
            </Link>
          }
        />
      );
    }

    const search = text.trim().toLowerCase();
    const shown = data.items.filter(
      (item) =>
        (notPlanned || !isNotPlanned(item)) &&
        (!project || item.project === project) &&
        `${item.title} ${item.project} #${item.number}`
          .toLowerCase()
          .includes(search),
    );
    const inColumn = (column: BoardItemRestResponseDto["column"]) =>
      shown.filter((item) => item.column === column);
    // The project of the URL stays as an option, also without items.
    const projects = [
      ...new Set([...data.items.map((item) => item.project), project]),
    ]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return (
      <>
        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            ref={searchInput}
            type="search"
            className="max-md:h-11 md:w-65"
            aria-label={t("board.search.label")}
            placeholder={t("board.search.placeholder")}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Select
            className="w-auto max-md:h-11"
            aria-label={t("board.project.label")}
            value={project}
            onChange={(event) => choose("project", event.target.value)}
          >
            <option value="">{t("board.project.all")}</option>
            {projects.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm md:min-h-9">
            <Checkbox
              checked={notPlanned}
              onChange={(event) =>
                choose("notPlanned", event.target.checked ? "true" : "")
              }
            />
            {t("board.notPlanned")}
          </label>
          {filtered && (
            <Button variant="ghost" className="max-md:h-11" onClick={clear}>
              {t("board.clear")}
            </Button>
          )}
          <p
            role="status"
            className="ml-auto text-sm text-muted-foreground tabular-nums"
          >
            {t("board.count", {
              shown: shown.length,
              total: data.items.length,
            })}
          </p>
        </div>
        {shown.length === 0 && filtered ? (
          <Empty
            title={t("board.noMatch.title")}
            description={t("board.noMatch.description")}
            action={
              <Button variant="outline" className="max-md:h-11" onClick={clear}>
                {t("board.noMatch.clear")}
              </Button>
            }
          />
        ) : (
          <>
            <fieldset className="border-b md:hidden">
              <legend className="sr-only">{t("board.column.label")}</legend>
              <div className="flex overflow-x-auto">
                {boardColumns().map((column) => (
                  <label
                    key={column}
                    className="flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center border-b-2 border-transparent px-1 text-sm font-medium whitespace-nowrap text-muted-foreground has-checked:border-primary has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-inset"
                  >
                    <input
                      ref={mobileColumn === column ? chosenColumn : undefined}
                      type="radio"
                      name="board-column"
                      className="sr-only"
                      checked={mobileColumn === column}
                      onChange={() => setMobileColumn(column)}
                    />
                    {t(`board.column.${column}`)}{" "}
                    <span className="font-normal tabular-nums">
                      {inColumn(column).length}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-col md:min-h-0 md:flex-1 md:flex-row md:overflow-x-auto">
              {boardColumns().map((column) => (
                <BoardColumn
                  key={column}
                  column={column}
                  items={inColumn(column)}
                  shownOnMobile={mobileColumn === column}
                  onMove={moveCard}
                  onOpen={open}
                  onDropCard={(id) => {
                    const item = data.items.find((each) => each.id === id);
                    if (item) moveCard(item, column);
                  }}
                  focused={focusedCard}
                  onHiddenFocus={focusChosenColumn}
                />
              ))}
            </div>
          </>
        )}
      </>
    );
  };

  return (
    // `data-fill` makes the root layout as high as the window.
    // The padding keeps every column in reach beside the panel.
    <div
      data-fill
      className={`flex flex-col gap-3 md:min-h-0 md:flex-1 ${openItem ? "md:pr-105" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">{t("board.title")}</h1>
        <BoardIssueNew project={project} />
      </div>
      {body()}
      {openItem && (
        <BoardIssuePanel
          item={openItem}
          onMove={(column) => moveCard(openItem, column)}
          onClose={() => setOpenId(undefined)}
          finalFocus={closedFocus}
        />
      )}
    </div>
  );
}
