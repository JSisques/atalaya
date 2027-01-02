import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BoardIssueControllerCommentV1Payload } from "@/core/api/api.types";
import { useDependencies } from "@/core/dependencies/dependencies";
import { BOARD_QUERY_RESOURCE } from "@/contexts/board/api/rest/board/board.rest";
import { commentBoardIssue } from "@/contexts/board/api/rest/board-issue/board-issue.rest";

export function useBoardComment() {
  const dependencies = useDependencies();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: BoardIssueControllerCommentV1Payload) =>
      commentBoardIssue(dependencies, body),
    onSuccess: (_, { id }) =>
      queryClient.invalidateQueries({
        queryKey: createQueryKeys(BOARD_QUERY_RESOURCE).detail(id),
      }),
  });
}
