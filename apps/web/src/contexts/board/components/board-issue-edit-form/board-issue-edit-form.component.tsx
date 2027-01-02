import { Button, Field, Input, Textarea } from "@jsisques/ui-kit";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { BoardIssueError } from "@/contexts/board/components/board-issue-error/board-issue-error.component";
import { useBoardIssueEdit } from "@/contexts/board/hooks/use-board-issue-edit/use-board-issue-edit.hook";

// The api has the same limits, and it is the one that decides.
const TITLE_MAX_LENGTH = 256;
const TEXT_MAX_LENGTH = 65_536;

export interface IBoardIssueEditFormProps {
  /** The `id` of the card. */
  readonly id: string;
  /** What the form starts with. A later value does not change it. */
  readonly title: string;
  readonly description: string;
  readonly onClose: () => void;
}

export function BoardIssueEditForm({
  id,
  title,
  description,
  onClose,
}: IBoardIssueEditFormProps) {
  const { t } = useTranslation();
  const edit = useBoardIssueEdit();
  // A text area only has `\n`, and GitHub may give `\r\n`.
  const [started] = useState(() => ({
    title,
    description: description.replaceAll("\r\n", "\n"),
  }));
  const form = useForm({ defaultValues: started });
  const { errors } = form.formState;
  const { setFocus } = form;
  const atMost = (max: number) => t("board.issue.atMost", { max });

  useEffect(() => setFocus("title"), [setFocus]);

  const submit = form.handleSubmit((values) => {
    const changes = {
      ...(values.title.trim() !== started.title && {
        title: values.title.trim(),
      }),
      ...(values.description !== started.description && {
        description: values.description,
      }),
    };
    if (Object.keys(changes).length === 0) onClose();
    else edit.mutate({ id, ...changes }, { onSuccess: onClose });
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("board.issue.title")} error={errors.title?.message}>
        <Input
          required
          className="max-md:h-11"
          {...form.register("title", {
            validate: (value) => {
              const { length } = value.trim();
              if (length === 0) return t("board.issue.required");
              return length <= TITLE_MAX_LENGTH || atMost(TITLE_MAX_LENGTH);
            },
          })}
        />
      </Field>
      <Field
        label={t("board.issue.description")}
        error={errors.description?.message}
      >
        <Textarea
          rows={8}
          {...form.register("description", {
            maxLength: {
              value: TEXT_MAX_LENGTH,
              message: atMost(TEXT_MAX_LENGTH),
            },
          })}
        />
      </Field>
      {edit.error && <BoardIssueError error={edit.error} />}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          className="max-md:h-11"
          disabled={edit.isPending}
          onClick={onClose}
        >
          {t("board.issue.cancel")}
        </Button>
        <Button type="submit" className="max-md:h-11" loading={edit.isPending}>
          {t("board.issue.save")}
        </Button>
      </div>
    </form>
  );
}
