import { describe, expect, it, vi } from "vitest";
import { fakeBoardClient } from "./fake-board-client.util";

describe("fakeBoardClient", () => {
  it("gives the call to its fake", async () => {
    const find = vi.fn().mockResolvedValue("find");
    const { http } = fakeBoardClient({ find });

    await expect(http!.get("/v1/board", {})).resolves.toBe("find");

    expect(find).toHaveBeenCalledOnce();
  });
});
