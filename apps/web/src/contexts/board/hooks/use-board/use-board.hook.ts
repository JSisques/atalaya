import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQuery } from "@tanstack/react-query";
import { useDependencies } from "@/core/dependencies/dependencies";
import {
  BOARD_QUERY_RESOURCE,
  findBoard,
} from "@/contexts/board/api/rest/board/board.rest";

export function useBoard() {
  const dependencies = useDependencies();

  return useQuery({
    queryKey: createQueryKeys(BOARD_QUERY_RESOURCE).list(),
    queryFn: ({ signal }) => findBoard(dependencies, signal),
  });
}
