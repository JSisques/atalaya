import { describe, expect, it } from "vitest";
import { BoardIssueMcpMapper } from "./board-issue-mcp.mapper";

const mapper = new BoardIssueMcpMapper();
const result = { id: "1", project: "app", number: 2, other: "not answered" };

describe("BoardIssueMcpMapper", () => {
  it("answers a created issue", () => {
    expect(mapper.toCreatedResponse(result)).toEqual({
      id: "1",
      project: "app",
      number: 2,
    });
  });

  it("answers the id of a changed issue", () => {
    expect(mapper.toChangedResponse(result)).toEqual({ id: "1" });
  });
});
