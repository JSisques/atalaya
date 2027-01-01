import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { TrackedRepositoryActivateCommand } from "@/contexts/repositories/application/commands/tracked-repository-activate/tracked-repository-activate.command";
import { TrackedRepositoryDeactivateCommand } from "@/contexts/repositories/application/commands/tracked-repository-deactivate/tracked-repository-deactivate.command";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";
import { TrackedRepositoryRestMapper } from "@/contexts/repositories/transport/rest/mappers/tracked-repository-rest/tracked-repository-rest.mapper";
import { TrackedRepositoryController } from "./tracked-repository.controller";

describe("TrackedRepositoryController", () => {
  const dispatch = vi.fn();
  const ask = vi.fn().mockResolvedValue(new PaginatedResult([], 0, 1, 0));
  const controller = new TrackedRepositoryController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
    new TrackedRepositoryRestMapper(),
  );

  beforeEach(() => vi.clearAllMocks());

  it("asks for the list", async () => {
    await expect(controller.find()).resolves.toEqual({ items: [] });

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(RepositoryFindAllQuery);
  });

  it.each([
    ["activate", TrackedRepositoryActivateCommand],
    ["deactivate", TrackedRepositoryDeactivateCommand],
  ] as const)("dispatches the id to %s", async (method, command) => {
    await controller[method]("42");

    const [dispatched] = dispatch.mock.calls[0]!;
    expect(dispatched).toBeInstanceOf(command);
    expect(dispatched).toMatchObject({ trackedRepositoryId: { value: 42 } });
  });

  it.each(["nope", "0", "-1", "1.5", "1e3", "0x10"])(
    "rejects the id %s",
    async (id) => {
      await expect(controller.activate(id)).rejects.toMatchObject({
        code: "INVALID_REQUEST",
      });
      expect(dispatch).not.toHaveBeenCalled();
    },
  );
});
