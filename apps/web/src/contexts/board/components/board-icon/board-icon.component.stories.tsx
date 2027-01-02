import type { Meta } from "@storybook/react-vite";
import { BoardIcon } from "./board-icon.component";

export default { component: BoardIcon } satisfies Meta<typeof BoardIcon>;

export function Done() {
  return <BoardIcon name="done" />;
}

export function PullRequest() {
  return <BoardIcon name="pull-request" />;
}
