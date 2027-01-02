import { createQueryKeys } from "@jsisques/react-kit/query";
import { useToast } from "@jsisques/ui-kit";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { BoardIssueControllerEditV1Payload } from "@/core/api/api.types";
import { useDependencies } from "@/core/dependencies/dependencies";
import { BOARD_QUERY_RESOURCE } from "@/contexts/board/api/rest/board/board.rest";
import { editBoardIssue } from "@/contexts/board/api/rest/board-issue/board-issue.rest";
import { useBoardReload } from "@/contexts/board/hooks/use-board-reload/use-board-reload.hook";

export function useBoardIssueEdit() {
  const { t } = useTranslation();
  const dependencies = useDependencies();
  const queryClient = useQueryClient();
  const toast = useToast();
  const reloadBoard = useBoardReload();

  return useMutation({
    mutationFn: (body: BoardIssueControllerEditV1Payload) =>
      editBoardIssue(dependencies, body),
    onSuccess: (_, { id }) => {
      toast({ variant: "success", title: t("board.issue.updated") });
      reloadBoard();
      // The form stays until the detail is the new one.
      return queryClient.invalidateQueries({
        queryKey: createQueryKeys(BOARD_QUERY_RESOURCE).detail(id),
      });
    },
  });
}
