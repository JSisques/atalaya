import type { Meta } from "@storybook/react-vite";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardScreen } from "./board.screen";

const item = (
  number: number,
  title: string,
  column: BoardItemRestResponseDto["column"],
): BoardItemRestResponseDto => ({
  id: String(number),
  type: "issue",
  project: "ui-kit",
  number,
  title,
  url: `https://github.example/acme/ui-kit/issues/${number}`,
  column,
  status: null,
  closeReason: column === "done" ? "completed" : null,
  draft: false,
  pullRequests: [],
});

const dependencies = (items: BoardItemRestResponseDto[]) =>
  fakeBoardClient({ find: async () => ({ items }) });

export default {
  component: BoardScreen,
  parameters: {
    dependencies: dependencies([
      item(16, "Add Skeleton", "backlog"),
      item(13, "Add Alert", "in-progress"),
      item(14, "Add Badge", "in-review"),
      item(21, "Go to a page from Pagination", "done"),
    ]),
  },
} satisfies Meta<typeof BoardScreen>;

export function Default() {
  return <BoardScreen />;
}

export function NoMatch() {
  return <BoardScreen />;
}

NoMatch.parameters = { url: "/?filter[project][eq]=gone" };

export function EmptyBoard() {
  return <BoardScreen />;
}

EmptyBoard.parameters = { dependencies: dependencies([]) };

export function Loading() {
  return <BoardScreen />;
}

Loading.parameters = {
  dependencies: fakeBoardClient({ find: () => new Promise(() => {}) }),
};

/** Any move fails: the card goes back, and a toast says why. */
export function RejectedMove() {
  return <BoardScreen />;
}

RejectedMove.parameters = {
  dependencies: fakeBoardClient({
    find: async () => ({ items: [item(13, "Add Alert", "in-progress")] }),
    move: () => Promise.reject(new Error("rejected")),
  }),
};
