import { Button, Field, Input, Select, Textarea } from "@jsisques/ui-kit";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type {
  BoardIssueControllerCreateV1Payload,
  RepositoryRestResponseDto,
} from "@/core/api/api.types";
import { BoardIssueError } from "@/contexts/board/components/board-issue-error/board-issue-error.component";

// The api has the same limits, and it is the one that decides.
const TITLE_MAX_LENGTH = 256;
const TEXT_MAX_LENGTH = 65_536;

export interface IBoardIssueCreateFormProps {
  /** The active ones. */
  readonly repositories: readonly RepositoryRestResponseDto[];
  /** The project that filters the board: its repository starts chosen. */
  readonly project: string;
  readonly isPending: boolean;
  readonly error: unknown;
  readonly onSubmit: (issue: BoardIssueControllerCreateV1Payload) => void;
  readonly onCancel: () => void;
}

export function BoardIssueCreateForm({
  repositories,
  project,
  isPending,
  error,
  onSubmit,
  onCancel,
}: IBoardIssueCreateFormProps) {
  const { t } = useTranslation();
  const form = useForm<BoardIssueControllerCreateV1Payload>({
    defaultValues: {
      repositoryId: repositories.find(({ name }) => name === project)?.id ?? "",
      type: "feature",
      title: "",
      description: "",
    },
  });
  const { errors } = form.formState;
  const required = t("board.issue.required");
  const atMost = (max: number) => t("board.issue.atMost", { max });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((issue) =>
        onSubmit({ ...issue, title: issue.title.trim() }),
      )}
      className="flex flex-col gap-4"
    >
      <Field
        label={t("board.issue.repository")}
        error={errors.repositoryId?.message}
      >
        <Select
          required
          className="w-full max-md:h-11"
          {...form.register("repositoryId", { required })}
        >
          <option value="">{t("board.issue.choose")}</option>
          {[...repositories]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label={t("board.issue.type")}>
        <Select className="w-full max-md:h-11" {...form.register("type")}>
          <option value="feature">{t("board.issue.feature")}</option>
          <option value="bug">{t("board.issue.bug")}</option>
        </Select>
      </Field>
      <Field label={t("board.issue.title")} error={errors.title?.message}>
        <Input
          required
          className="max-md:h-11"
          {...form.register("title", {
            validate: (title) => {
              const { length } = title.trim();
              if (length === 0) return required;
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
          rows={5}
          {...form.register("description", {
            maxLength: {
              value: TEXT_MAX_LENGTH,
              message: atMost(TEXT_MAX_LENGTH),
            },
          })}
        />
      </Field>
      {error ? <BoardIssueError error={error} mayBeDone /> : null}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          className="max-md:h-11"
          disabled={isPending}
          onClick={onCancel}
        >
          {t("board.issue.cancel")}
        </Button>
        <Button type="submit" className="max-md:h-11" loading={isPending}>
          {t("board.issue.submit")}
        </Button>
      </div>
    </form>
  );
}
