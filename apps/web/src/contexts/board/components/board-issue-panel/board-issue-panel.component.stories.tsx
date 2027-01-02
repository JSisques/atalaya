import type { Meta } from "@storybook/react-vite";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { BoardIssuePanel } from "./board-issue-panel.component";

export default {
  component: BoardIssuePanel,
  parameters: {
    dependencies: fakeBoardClient({
      detail: async () =>
        fakeIssueDetail({ description: "A small label.\nWith two lines." }),
    }),
  },
} satisfies Meta<typeof BoardIssuePanel>;

const item = {
  id: "1",
  type: "issue" as const,
  project: "ui-kit",
  number: 14,
  title: "Add Badge",
  url: "https://github.example/acme/ui-kit/issues/14",
  column: "in-review" as const,
  status: "In review",
  closeReason: null,
  draft: false,
  pullRequests: [
    {
      project: "ui-kit",
      number: 25,
      title: "Add Badge",
      url: "https://github.example/acme/ui-kit/pull/25",
      state: "open" as const,
    },
  ],
};

export function Default() {
  return (
    <BoardIssuePanel
      item={item}
      onMove={() => {}}
      onClose={() => {}}
      finalFocus={() => null}
    />
  );
}
