import {
  Button,
  buttonVariants,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Empty,
  Spinner,
} from "@jsisques/ui-kit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { BoardIssueCreateForm } from "@/contexts/board/components/board-issue-create-form/board-issue-create-form.component";
import { useBoardIssueCreate } from "@/contexts/board/hooks/use-board-issue-create/use-board-issue-create.hook";
import { useBoardRepositories } from "@/contexts/board/hooks/use-board-repositories/use-board-repositories.hook";

export interface IBoardIssueNewProps {
  /** The project that filters the board, or an empty text. */
  readonly project: string;
}

type TCreate = ReturnType<typeof useBoardIssueCreate>;

// It mounts with the dialog, so the repositories are read when it opens.
function BoardIssueNewContent({
  project,
  create,
  onClose,
}: IBoardIssueNewProps & {
  readonly create: TCreate;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, error, refetch } = useBoardRepositories();

  if (!data) {
    return error ? (
      <ErrorMessage error={error} onRetry={() => void refetch()} />
    ) : (
      <Spinner
        label={t("board.issue.loadingRepositories")}
        className="size-6 self-center"
      />
    );
  }
  const active = data.items.filter((repository) => repository.active);
  if (active.length === 0) {
    return (
      <Empty
        title={t("board.issue.noRepositories.title")}
        description={t("board.issue.noRepositories.description")}
        action={
          <Link
            to="/settings/repositories"
            className={buttonVariants({
              variant: "outline",
              className: "max-md:h-11",
            })}
          >
            {t("board.empty.action")}
          </Link>
        }
      />
    );
  }
  return (
    <BoardIssueCreateForm
      repositories={active}
      project={project}
      isPending={create.isPending}
      error={create.error}
      onSubmit={(issue) => create.mutate(issue, { onSuccess: onClose })}
      onCancel={onClose}
    />
  );
}

export function BoardIssueNew({ project }: IBoardIssueNewProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const create = useBoardIssueCreate();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing would lose what was typed, and the answer.
        if (create.isPending) return;
        if (next) create.reset();
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button className="max-md:h-11" />}>
        {t("board.issue.new")}
      </DialogTrigger>
      <DialogContent
        closeLabel={t("board.issue.close")}
        className="max-md:[&>button]:size-11"
      >
        <DialogTitle>{t("board.issue.new")}</DialogTitle>
        <BoardIssueNewContent
          project={project}
          create={create}
          onClose={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
