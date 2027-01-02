import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQuery } from "@tanstack/react-query";
import { useDependencies } from "@/core/dependencies/dependencies";
import { BOARD_QUERY_RESOURCE } from "@/contexts/board/api/rest/board/board.rest";
import { findBoardIssue } from "@/contexts/board/api/rest/board-issue/board-issue.rest";

export function useBoardIssue(id: string) {
  const dependencies = useDependencies();

  return useQuery({
    queryKey: createQueryKeys(BOARD_QUERY_RESOURCE).detail(id),
    queryFn: ({ signal }) => findBoardIssue(dependencies, id, signal),
  });
}
