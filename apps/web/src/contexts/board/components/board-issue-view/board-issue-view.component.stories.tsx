import { Sheet, SheetContent } from "@jsisques/ui-kit";
import type { Meta } from "@storybook/react-vite";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { BoardIssueView } from "./board-issue-view.component";

export default {
  component: BoardIssueView,
} satisfies Meta<typeof BoardIssueView>;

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
    <Sheet open modal={false}>
      <SheetContent closeLabel="Close panel">
        <BoardIssueView item={item} onMove={() => {}} />
      </SheetContent>
    </Sheet>
  );
}

export function Loading() {
  return <Default />;
}

Loading.parameters = {
  dependencies: fakeBoardClient({ detail: () => new Promise(() => {}) }),
};

export function Failed() {
  return <Default />;
}

Failed.parameters = {
  dependencies: fakeBoardClient({
    detail: () => Promise.reject(new Error("failed")),
  }),
};

export function ManyComments() {
  return <Default />;
}

ManyComments.parameters = {
  dependencies: fakeBoardClient({
    detail: async () =>
      fakeIssueDetail({
        description: "A long description.\n".repeat(30),
        comments: [
          {
            id: "1",
            author: "octocat",
            body: "Looks good.",
            createdAt: "2026-03-04T10:00:00.000Z",
          },
        ],
        commentCount: 120,
      }),
  }),
};
