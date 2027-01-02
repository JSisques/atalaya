import type { Meta } from "@storybook/react-vite";
import { BoardColumn } from "./board-column.component";

export default { component: BoardColumn } satisfies Meta<typeof BoardColumn>;

export function Default() {
  return (
    <BoardColumn
      column="in-progress"
      shownOnMobile
      items={[
        {
          id: "1",
          type: "issue",
          project: "ui-kit",
          number: 13,
          title: "Add Alert",
          url: "https://github.example/acme/ui-kit/issues/13",
          column: "in-progress",
          status: "In progress",
          closeReason: null,
          draft: false,
          pullRequests: [],
        },
      ]}
    />
  );
}

export function Empty() {
  return <BoardColumn column="done" items={[]} shownOnMobile />;
}
