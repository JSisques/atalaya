import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RepositoryImportAdvanceCommand } from "@/contexts/history/application/commands/repository-import-advance/repository-import-advance.command";
import { RepositoryImportJob } from "./repository-import.job";

describe("RepositoryImportJob", () => {
  const dispatch = vi.fn();
  const job = new RepositoryImportJob({ dispatch } as unknown as ICommandBus);

  beforeEach(() => {
    vi.useFakeTimers();
    dispatch.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("imports pages until nothing is pending", async () => {
    dispatch
      .mockResolvedValueOnce({ id: "import" })
      .mockResolvedValueOnce({ id: null });

    await job.run();

    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(
      RepositoryImportAdvanceCommand,
    );
  });

  it("starts no more pages after 40 seconds", async () => {
    dispatch.mockImplementation(async () => {
      vi.advanceTimersByTime(15_000);
      return { id: "import" };
    });

    await job.run();

    expect(dispatch).toHaveBeenCalledTimes(3);
  });
});
