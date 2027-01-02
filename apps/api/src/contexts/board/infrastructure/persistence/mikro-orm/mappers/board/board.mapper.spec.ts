import { describe, expect, it } from "vitest";
import { BoardMapper } from "./board.mapper";

const url = "https://github.example/acme/sample-app/issues/1";
const common = {
  id: "1",
  number: 1,
  title: "Sample",
  url,
  repositoryUrl: url,
  openedAt: new Date(0),
};
const issue = {
  ...common,
  closedAt: null,
  closeReason: null,
  statusId: null,
  statusName: null,
  pullRequests: ["2"],
  workerStatusId: null,
  workerClosedAt: null,
  workerTitle: "sample",
};
const pullRequest = {
  ...common,
  draft: false,
  closedAt: null,
  mergedAt: null,
  labels: ["bug"],
};

describe("BoardMapper", () => {
  const mapper = new BoardMapper();

  it("reads each field of an issue", () => {
    expect(
      mapper.toIssue({
        ...issue,
        closedAt: new Date(1),
        closeReason: "not-planned",
        statusId: "6",
        statusName: "Not planned",
        workerStatusId: "4",
        workerClosedAt: new Date(2),
        workerTitle: "sample",
      }),
    ).toEqual({
      ...common,
      closedAt: new Date(1),
      closeReason: "not-planned",
      statusColumn: "backlog",
      status: "Not planned",
      pullRequests: ["2"],
      workerStatusId: "4",
      workerClosedAt: new Date(2),
      workerTitle: "sample",
    });
  });

  it.each([
    [null, "backlog"],
    ["0", "backlog"],
    ["2", "backlog"],
    ["3", "backlog"],
    ["4", "in-progress"],
    ["8", "in-review"],
    ["5", "backlog"],
    ["unknown", "backlog"],
  ])("reads the column of the status %s as %s", (statusId, column) => {
    expect(mapper.toIssue({ ...issue, statusId }).statusColumn).toBe(column);
  });

  it.each([
    [false, null, null, "open"],
    [true, null, null, "draft"],
    [true, new Date(1), null, "closed"],
    [false, new Date(1), new Date(1), "merged"],
  ])(
    "reads a pull request with draft %s, closed %s and merged %s as %s",
    (draft, closedAt, mergedAt, state) => {
      expect(
        mapper.toPullRequest({ ...pullRequest, draft, closedAt, mergedAt }),
      ).toEqual({ ...common, state, labels: ["bug"] });
    },
  );
});
