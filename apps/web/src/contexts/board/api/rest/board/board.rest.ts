import type {
  BoardItemRestResponseDto,
  BoardListRestResponseDto,
} from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the board in the query keys of the hooks. */
export const BOARD_QUERY_RESOURCE = "board";

/** Names the moves in the mutation cache. */
export const BOARD_MOVE_KEY = [BOARD_QUERY_RESOURCE, "move"];

export type IBoardMove = Pick<BoardItemRestResponseDto, "id" | "column">;

/** The whole board: the API does not paginate. */
export function findBoard(
  { http = httpClient }: Pick<IDependencies, "http">,
  signal: AbortSignal,
): Promise<BoardListRestResponseDto> {
  return http.get<BoardListRestResponseDto>("/v1/board", { signal });
}

/** Writes the column of a card to GitHub. */
export function moveBoardItem(
  { http = httpClient }: Pick<IDependencies, "http">,
  { id, column }: IBoardMove,
): Promise<void> {
  return http.post<void>("/v1/board/moves", { body: { id, column } });
}
