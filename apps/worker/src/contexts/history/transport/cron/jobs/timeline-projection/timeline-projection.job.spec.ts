import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { describe, expect, it, vi } from "vitest";
import { TimelineProjectCommand } from "@/contexts/history/application/commands/timeline-project/timeline-project.command";
import { TimelineProjectionJob } from "./timeline-projection.job";

describe("TimelineProjectionJob", () => {
  it("projects what is new", async () => {
    const dispatch = vi.fn();

    await new TimelineProjectionJob({
      dispatch,
    } as unknown as ICommandBus).run();

    expect(dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.any(TimelineProjectCommand),
    );
  });
});
