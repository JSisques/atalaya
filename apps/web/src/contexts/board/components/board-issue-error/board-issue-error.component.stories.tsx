import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { Meta } from "@storybook/react-vite";
import { BoardIssueError } from "./board-issue-error.component";

export default {
  component: BoardIssueError,
} satisfies Meta<typeof BoardIssueError>;

const problem = (code: string, status: number) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

export function Rejected() {
  return <BoardIssueError error={problem("GITHUB_ISSUE_REJECTED", 422)} />;
}

export function Unconfirmed() {
  return <BoardIssueError error={problem("NETWORK_ERROR", 0)} mayBeDone />;
}
