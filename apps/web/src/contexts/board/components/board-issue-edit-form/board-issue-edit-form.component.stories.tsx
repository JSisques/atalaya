import type { Meta } from "@storybook/react-vite";
import { BoardIssueEditForm } from "./board-issue-edit-form.component";

export default {
  component: BoardIssueEditForm,
} satisfies Meta<typeof BoardIssueEditForm>;

export function Default() {
  return (
    <BoardIssueEditForm
      id="1"
      title="Add Badge"
      description="A small label."
      onClose={() => {}}
    />
  );
}
