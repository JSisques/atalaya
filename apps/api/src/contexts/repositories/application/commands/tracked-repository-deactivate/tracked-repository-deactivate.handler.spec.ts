import { describe, expect, it, vi } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryDeactivateCommand } from "./tracked-repository-deactivate.command";
import { TrackedRepositoryDeactivateHandler } from "./tracked-repository-deactivate.handler";

const stored = (active: boolean) =>
  new TrackedRepositoryBuilderFactory()
    .create()
    .withId(new TrackedRepositoryIdValueObject(42))
    .withActive(new TrackedRepositoryActiveValueObject(active))
    .withCreatedAt(new DateValueObject(new Date(0)))
    .withVersion(1)
    .build();

function setUp(existing: ReturnType<typeof stored> | null) {
  const repositories = {
    findById: vi.fn().mockResolvedValue(existing),
    save: vi.fn(),
    delete: vi.fn(),
  };
  return {
    repositories,
    handler: new TrackedRepositoryDeactivateHandler(repositories),
  };
}
const command = new TrackedRepositoryDeactivateCommand({ id: 42 });

describe("TrackedRepositoryDeactivateHandler", () => {
  it("deactivates the stored one, and keeps it", async () => {
    const existing = stored(true);
    const { handler, repositories } = setUp(existing);

    await expect(handler.execute(command)).resolves.toEqual({ id: 42 });

    expect(repositories.save).toHaveBeenCalledWith(existing);
    expect(existing.active.value).toBe(false);
    expect(repositories.delete).not.toHaveBeenCalled();
  });

  it.each([
    ["was never activated", null],
    ["is inactive", stored(false)],
  ])("changes nothing when it %s", async (_, existing) => {
    const { handler, repositories } = setUp(existing);

    await expect(handler.execute(command)).resolves.toEqual({ id: 42 });

    expect(repositories.save).not.toHaveBeenCalled();
  });
});
