import { describe, expect, it } from "vitest";
import { BoardIssueDetailViewModel } from "./board-issue-detail.view-model";

describe("BoardIssueDetailViewModel", () => {
  it("has what it was made with", () => {
    const props = {
      id: "1",
      title: "sample",
      description: "",
      author: null,
      comments: [
        { id: "IC_1", author: "someone", body: "a", createdAt: new Date(1) },
      ],
      commentCount: 1,
    };

    expect({ ...new BoardIssueDetailViewModel(props) }).toEqual(props);
  });
});
