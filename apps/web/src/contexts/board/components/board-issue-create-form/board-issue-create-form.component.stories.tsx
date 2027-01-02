import type { Meta } from "@storybook/react-vite";
import { BoardIssueCreateForm } from "./board-issue-create-form.component";

export default {
  component: BoardIssueCreateForm,
} satisfies Meta<typeof BoardIssueCreateForm>;

export function Default() {
  return (
    <div className="max-w-lg">
      <BoardIssueCreateForm
        repositories={[
          {
            id: "1",
            name: "ui-kit",
            url: "https://github.example/acme/ui-kit",
            private: false,
            fork: false,
            pushedAt: null,
            active: true,
          },
        ]}
        project="ui-kit"
        isPending={false}
        error={null}
        onSubmit={() => {}}
        onCancel={() => {}}
      />
    </div>
  );
}
