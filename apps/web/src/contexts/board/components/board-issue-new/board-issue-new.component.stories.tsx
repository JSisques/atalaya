import type { Meta } from "@storybook/react-vite";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardIssueNew } from "./board-issue-new.component";

const repositories = async () => ({
  items: [
    {
      id: "1",
      name: "ui-kit",
      url: "https://github.example/acme/ui-kit",
      private: false,
      fork: false,
      pushedAt: null,
      active: true,
    },
  ],
});

export default {
  component: BoardIssueNew,
  parameters: { dependencies: fakeBoardClient({ repositories }) },
} satisfies Meta<typeof BoardIssueNew>;

export function Default() {
  return <BoardIssueNew project="" />;
}

/** Any issue fails: the dialog keeps what was typed. */
export function Rejected() {
  return <BoardIssueNew project="" />;
}

Rejected.parameters = {
  dependencies: fakeBoardClient({
    repositories,
    create: () => Promise.reject(new Error("rejected")),
  }),
};

export function NoRepositories() {
  return <BoardIssueNew project="" />;
}

NoRepositories.parameters = { dependencies: fakeBoardClient() };
