import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQuery } from "@tanstack/react-query";
import { useDependencies } from "@/core/dependencies/dependencies";
import { BOARD_QUERY_RESOURCE } from "@/contexts/board/api/rest/board/board.rest";
import { findBoardRepositories } from "@/contexts/board/api/rest/board-repository/board-repository.rest";

export function useBoardRepositories() {
  const dependencies = useDependencies();

  return useQuery({
    queryKey: [...createQueryKeys(BOARD_QUERY_RESOURCE).all, "repositories"],
    queryFn: ({ signal }) => findBoardRepositories(dependencies, signal),
  });
}
