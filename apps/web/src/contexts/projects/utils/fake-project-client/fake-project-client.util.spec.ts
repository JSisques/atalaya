import { describe, expect, it, vi } from "vitest";
import { fakeProjectClient } from "./fake-project-client.util";

describe("fakeProjectClient", () => {
  it("gives the call to its fake", async () => {
    const find = vi.fn().mockResolvedValue("find");
    const { http } = fakeProjectClient({ find });

    await expect(http!.get("/v1/projects", {})).resolves.toBe("find");
  });

  it("has no projects by default", async () => {
    const { http } = fakeProjectClient();

    await expect(http!.get("/v1/projects", {})).resolves.toEqual({ items: [] });
  });
});
