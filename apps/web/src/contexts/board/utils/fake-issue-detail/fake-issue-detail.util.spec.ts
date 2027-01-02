import { describe, expect, it } from "vitest";
import { fakeIssueDetail } from "./fake-issue-detail.util";

describe("fakeIssueDetail", () => {
  it("gives an issue with nothing written, and its changes", () => {
    expect(fakeIssueDetail({ id: "7" })).toMatchObject({
      id: "7",
      description: "",
      comments: [],
      commentCount: 0,
    });
  });
});
