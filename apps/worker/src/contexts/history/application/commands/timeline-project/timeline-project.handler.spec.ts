import { describe, expect, it, vi } from "vitest";
import { TimelineProjectHandler } from "./timeline-project.handler";

describe("TimelineProjectHandler", () => {
  it("brings the projections up to date", async () => {
    const catchUp = vi.fn();

    await expect(
      new TimelineProjectHandler({ catchUp }).execute(),
    ).resolves.toEqual({ id: null });

    expect(catchUp).toHaveBeenCalledOnce();
  });
});
