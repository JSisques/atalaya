import { describe, expect, it, vi } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryDeactivateCommand } from "./tracked-repository-deactivate.command";
import { TrackedRepositoryDeactivateHandler } from "./tracked-repository-deactivate.handler";

const stored = (active: boolean) =>
  new TrackedRepositoryBuilderFactory()
    .create()
    .withExternalId(new TrackedRepositoryExternalIdValueObject("42"))
    .withActive(new TrackedRepositoryActiveValueObject(active))
    .withCreatedAt(new DateValueObject(new Date(0)))
    .withVersion(1)
    .build();

function setUp(existing: ReturnType<typeof stored> | null) {
  const repository = {
    findById: vi.fn(),
    findByExternalId: vi.fn().mockResolvedValue(existing),
    save: vi.fn(),
    delete: vi.fn(),
  };
  return {
    repository,
    handler: new TrackedRepositoryDeactivateHandler(repository),
  };
}
const command = new TrackedRepositoryDeactivateCommand({ externalId: "42" });

describe("TrackedRepositoryDeactivateHandler", () => {
  it("deactivates the stored one, and keeps it", async () => {
    const existing = stored(true);
    const { handler, repository } = setUp(existing);

    await expect(handler.execute(command)).resolves.toEqual({
      id: existing.id.value,
    });

    expect(repository.findByExternalId).toHaveBeenCalledWith(
      new TrackedRepositoryExternalIdValueObject("42"),
    );
    expect(repository.save).toHaveBeenCalledWith(existing);
    expect(existing.active.value).toBe(false);
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it.each([
    ["was never activated", null],
    ["is inactive", stored(false)],
  ])("changes nothing when it %s", async (_, existing) => {
    const { handler, repository } = setUp(existing);

    await expect(handler.execute(command)).resolves.toEqual({
      id: existing?.id.value ?? null,
    });

    expect(repository.save).not.toHaveBeenCalled();
  });
});
