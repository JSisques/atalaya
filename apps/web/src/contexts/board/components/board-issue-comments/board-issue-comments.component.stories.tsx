import type { Meta } from "@storybook/react-vite";
import { BoardIssueComments } from "./board-issue-comments.component";

export default {
  component: BoardIssueComments,
} satisfies Meta<typeof BoardIssueComments>;

const url = "https://github.example/acme/ui-kit/issues/14";

export function LastOnes() {
  return (
    <BoardIssueComments
      comments={[
        {
          id: "1",
          author: "octocat",
          body: "Two lines:\nthe second one.",
          createdAt: "2026-03-04T10:00:00.000Z",
        },
        {
          id: "2",
          author: null,
          body: "Old",
          createdAt: "2026-03-05T10:00:00.000Z",
        },
      ]}
      commentCount={120}
      url={url}
    />
  );
}

export function None() {
  return <BoardIssueComments comments={[]} commentCount={0} url={url} />;
}
