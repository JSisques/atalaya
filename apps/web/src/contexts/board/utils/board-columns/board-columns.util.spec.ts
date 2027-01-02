import { describe, expect, it } from "vitest";
import { boardColumns } from "./board-columns.util";

describe("boardColumns", () => {
  it("has the four columns in the order of the board", () => {
    expect(boardColumns()).toEqual([
      "backlog",
      "in-progress",
      "in-review",
      "done",
    ]);
  });
});
