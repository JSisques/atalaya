import type { BoardListRestResponseDto } from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the board in the query keys of the hooks. */
export const BOARD_QUERY_RESOURCE = "board";

/** The whole board: the API does not paginate. */
export function findBoard(
  { http = httpClient }: Pick<IDependencies, "http">,
  signal: AbortSignal,
): Promise<BoardListRestResponseDto> {
  return http.get<BoardListRestResponseDto>("/v1/board", { signal });
}
