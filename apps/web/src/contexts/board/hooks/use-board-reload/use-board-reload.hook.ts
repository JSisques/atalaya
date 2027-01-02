import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQueryClient } from "@tanstack/react-query";
import {
  BOARD_MOVE_KEY,
  BOARD_QUERY_RESOURCE,
} from "@/contexts/board/api/rest/board/board.rest";

/**
 * Reads the board again after a change that is not a move. While a card is
 * moving it does nothing: the last move reads it, and before that it would undo
 * the moves.
 */
export function useBoardReload() {
  const queryClient = useQueryClient();

  return () => {
    if (queryClient.isMutating({ mutationKey: BOARD_MOVE_KEY }) > 0) return;
    void queryClient.invalidateQueries({
      queryKey: createQueryKeys(BOARD_QUERY_RESOURCE).list(),
    });
  };
}
