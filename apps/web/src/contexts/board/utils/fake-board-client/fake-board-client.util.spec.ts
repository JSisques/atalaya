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

  it("gives the calls of an issue and of the repositories to their fakes", async () => {
    const fake = vi.fn().mockResolvedValue("done");
    const { http } = fakeBoardClient({
      detail: fake,
      create: fake,
      edit: fake,
      comment: fake,
      repositories: fake,
    });

    await http!.get("/v1/board/issues/detail?id=1%2Fissue%2F2", {});
    await http!.post("/v1/board/issues", { body: "create" });
    await http!.patch("/v1/board/issues", { body: "edit" });
    await http!.post("/v1/board/comments", { body: "comment" });
    await http!.get("/v1/repositories", {});

    expect(fake.mock.calls).toEqual([
      ["1/issue/2"],
      ["create"],
      ["edit"],
      ["comment"],
      [],
    ]);
  });
});
