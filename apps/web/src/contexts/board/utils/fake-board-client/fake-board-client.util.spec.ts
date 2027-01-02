import { describe, expect, it, vi } from "vitest";
import { fakeBoardClient } from "./fake-board-client.util";

describe("fakeBoardClient", () => {
  it("gives the call to its fake", async () => {
    const find = vi.fn().mockResolvedValue("find");
    const { http } = fakeBoardClient({ find });

    await expect(http!.get("/v1/board", {})).resolves.toBe("find");

    expect(find).toHaveBeenCalledOnce();
  });

  it("gives the body of a move to its fake", async () => {
    const move = vi.fn().mockResolvedValue(undefined);
    const { http } = fakeBoardClient({ move });
    const body = { id: "1", column: "done" };

    await http!.post("/v1/board/moves", { body });

    expect(move).toHaveBeenCalledWith(body);
  });
});
