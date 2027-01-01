import { describe, expect, it, vi } from "vitest";
import { fakeRepositoryClient } from "./fake-repository-client.util";

describe("fakeRepositoryClient", () => {
  it("gives each call to its fake", async () => {
    const find = vi.fn().mockResolvedValue("find");
    const activate = vi.fn();
    const deactivate = vi.fn();
    const { http } = fakeRepositoryClient({ find, activate, deactivate });

    await http!.get("/v1/repositories", {});
    await http!.put("/v1/repositories/7/activation");
    await http!.delete("/v1/repositories/8/activation");

    expect(find).toHaveBeenCalledOnce();
    expect(activate).toHaveBeenCalledWith("7");
    expect(deactivate).toHaveBeenCalledWith("8");
  });
});
