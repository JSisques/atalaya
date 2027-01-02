import type { Meta } from "@storybook/react-vite";
import { BoardCard } from "./board-card.component";

export default { component: BoardCard } satisfies Meta<typeof BoardCard>;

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

const moves = {
  onMove: () => {},
  onOpen: () => {},
  focused: { current: null },
  onHiddenFocus: () => {},
};

export function WithPullRequest() {
  return (
    <ul className="max-w-80">
      <BoardCard {...moves} item={item} />
    </ul>
  );
}

export function Backlog() {
  return (
    <ul className="max-w-70">
      <BoardCard
        {...moves}
        item={{ ...item, column: "backlog", status: null, pullRequests: [] }}
      />
    </ul>
  );
}
