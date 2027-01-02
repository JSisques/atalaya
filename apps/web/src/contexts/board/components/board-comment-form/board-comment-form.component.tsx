import { Button, Field, Textarea } from "@jsisques/ui-kit";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { BoardIssueError } from "@/contexts/board/components/board-issue-error/board-issue-error.component";
import { useBoardComment } from "@/contexts/board/hooks/use-board-comment/use-board-comment.hook";

// The api has the same limit, and it is the one that decides.
const TEXT_MAX_LENGTH = 65_536;

export interface IBoardCommentFormProps {
  /** The `id` of the card. */
  readonly id: string;
}

export function BoardCommentForm({ id }: IBoardCommentFormProps) {
  const { t } = useTranslation();
  const comment = useBoardComment();
  const form = useForm<{ body: string }>({ defaultValues: { body: "" } });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ body }) =>
        comment.mutate({ id, body }, { onSuccess: () => form.reset() }),
      )}
      className="flex flex-col gap-2"
    >
      <Field
        label={<span className="sr-only">{t("board.issue.newComment")}</span>}
        error={form.formState.errors.body?.message}
      >
        <Textarea
          rows={3}
          placeholder={t("board.issue.commentPlaceholder")}
          readOnly={comment.isPending}
          {...form.register("body", {
            validate: (body) => {
              if (body.trim() === "") return t("board.issue.required");
              return (
                body.length <= TEXT_MAX_LENGTH ||
                t("board.issue.atMost", { max: TEXT_MAX_LENGTH })
              );
            },
          })}
        />
      </Field>
      {comment.error && <BoardIssueError error={comment.error} mayBeDone />}
      <Button
        type="submit"
        variant="outline"
        className="self-end max-md:h-11"
        loading={comment.isPending}
      >
        {t("board.issue.comment")}
      </Button>
    </form>
  );
}
