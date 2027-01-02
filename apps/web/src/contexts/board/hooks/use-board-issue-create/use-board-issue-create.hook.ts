import { useToast } from "@jsisques/ui-kit";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { BoardIssueControllerCreateV1Payload } from "@/core/api/api.types";
import { useDependencies } from "@/core/dependencies/dependencies";
import { createBoardIssue } from "@/contexts/board/api/rest/board-issue/board-issue.rest";
import { useBoardReload } from "@/contexts/board/hooks/use-board-reload/use-board-reload.hook";

export function useBoardIssueCreate() {
  const { t } = useTranslation();
  const dependencies = useDependencies();
  const toast = useToast();
  const reloadBoard = useBoardReload();

  return useMutation({
    mutationFn: (body: BoardIssueControllerCreateV1Payload) =>
      createBoardIssue(dependencies, body),
    onSuccess: ({ project, number }) => {
      toast({
        variant: "success",
        title: t("board.issue.created"),
        description: `${project} #${number}`,
      });
      reloadBoard();
    },
  });
}
