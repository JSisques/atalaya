import { translateError } from "@jsisques/react-kit/i18n";
import { createQueryKeys } from "@jsisques/react-kit/query";
import { useToast } from "@jsisques/ui-kit";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type {
  BoardItemRestResponseDto,
  BoardListRestResponseDto,
} from "@/core/api/api.types";
import { useDependencies } from "@/core/dependencies/dependencies";
import {
  BOARD_QUERY_RESOURCE,
  moveBoardItem,
} from "@/contexts/board/api/rest/board/board.rest";

export interface IBoardMoveVariables {
  /** The card as it is before the move. */
  readonly item: BoardItemRestResponseDto;
  readonly column: BoardItemRestResponseDto["column"];
}

const MOVE_KEY = [BOARD_QUERY_RESOURCE, "move"];

const moved = (
  card: BoardItemRestResponseDto,
  column: BoardItemRestResponseDto["column"],
): BoardItemRestResponseDto => ({
  ...card,
  column,
  // Only the backlog shows it.
  status: column === "backlog" ? "Backlog" : card.status,
  closeReason: column === "done" ? "completed" : null,
});

/** Moves a card at once, and puts it back if GitHub does not accept it. */
export function useBoardMove() {
  const { t } = useTranslation();
  const dependencies = useDependencies();
  const queryClient = useQueryClient();
  const toast = useToast();
  const queryKey = createQueryKeys(BOARD_QUERY_RESOURCE).list();
  // Each card that is moving, as the api has it: where it goes back to.
  const confirmed = useRef(new Map<string, BoardItemRestResponseDto>());

  const change = (
    id: string,
    next: (card: BoardItemRestResponseDto) => BoardItemRestResponseDto,
  ) =>
    queryClient.setQueryData<BoardListRestResponseDto>(
      queryKey,
      (board) =>
        board && {
          ...board,
          items: board.items.map((card) =>
            card.id === id ? next(card) : card,
          ),
        },
    );
  const ref = ({ project, number }: BoardItemRestResponseDto) =>
    `${project} #${number}`;

  return useMutation({
    mutationKey: MOVE_KEY,
    // One after another, so the last move of a card is the last one in GitHub.
    scope: { id: MOVE_KEY.join() },
    mutationFn: ({ item, column }: IBoardMoveVariables) =>
      moveBoardItem(dependencies, { id: item.id, column }),
    onMutate: async ({ item, column }) => {
      if (!confirmed.current.has(item.id)) {
        confirmed.current.set(item.id, item);
      }
      // One that was on its way would bring back the old column.
      await queryClient.cancelQueries({ queryKey });
      change(item.id, (card) => moved(card, column));
    },
    onSuccess: (_, { item, column }) => {
      confirmed.current.set(item.id, moved(item, column));
      toast({
        variant: "success",
        title: t("board.move.done", { column: t(`board.column.${column}`) }),
        description: ref(item),
      });
    },
    onError: (error, { item, column }) => {
      const before = confirmed.current.get(item.id) ?? item;
      // Only this card, and not if a later move has it elsewhere.
      change(item.id, (card) => (card.column === column ? before : card));
      const stays = t("board.move.stays", {
        ref: ref(item),
        column: t(`board.column.${before.column}`),
      });
      toast({
        variant: "destructive",
        title: t("board.move.rejected"),
        description: `${translateError(t, error)} ${stays}`,
      });
    },
    onSettled: () => {
      // This one still counts. Reading before the last one would undo the others.
      if (queryClient.isMutating({ mutationKey: MOVE_KEY }) === 1) {
        confirmed.current.clear();
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
