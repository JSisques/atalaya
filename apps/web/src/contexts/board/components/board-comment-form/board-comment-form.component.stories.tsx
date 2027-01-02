import type { Meta } from "@storybook/react-vite";
import { BoardCommentForm } from "./board-comment-form.component";

export default {
  component: BoardCommentForm,
} satisfies Meta<typeof BoardCommentForm>;

export function Default() {
  return <BoardCommentForm id="1" />;
}
