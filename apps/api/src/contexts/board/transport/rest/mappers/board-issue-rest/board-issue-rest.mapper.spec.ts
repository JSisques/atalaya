import { describe, expect, it } from "vitest";
import { BoardIssueRestMapper } from "./board-issue-rest.mapper";

describe("BoardIssueRestMapper", () => {
  it("writes the date of each comment in ISO", () => {
    const detail = {
      id: "1",
      title: "sample",
      description: "",
      author: "someone",
      comments: [
        { id: "IC_1", author: null, body: "a", createdAt: new Date(0) },
      ],
      commentCount: 1,
    };

    expect(new BoardIssueRestMapper().toDetailResponse(detail)).toEqual({
      ...detail,
      comments: [
        { ...detail.comments[0], createdAt: "1970-01-01T00:00:00.000Z" },
      ],
    });
  });
});
