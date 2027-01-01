import { describe, expect, it, vi } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { RepositoryNotFoundException } from "@/contexts/repositories/domain/exceptions/repository-not-found/repository-not-found.exception";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryActivateCommand } from "./tracked-repository-activate.command";
import { TrackedRepositoryActivateHandler } from "./tracked-repository-activate.handler";

const now = new Date("2026-02-03T04:05:06.000Z");
const stored = (active: boolean) =>
  new TrackedRepositoryBuilderFactory()
    .create()
    .withExternalId(new TrackedRepositoryExternalIdValueObject("42"))
    .withActive(new TrackedRepositoryActiveValueObject(active))
    .withCreatedAt(new DateValueObject(new Date(0)))
    .withVersion(1)
    .build();

function setUp(existing: ReturnType<typeof stored> | null = null) {
  const repository = {
    findById: vi.fn(),
    findByExternalId: vi.fn().mockResolvedValue(existing),
    save: vi.fn(),
    delete: vi.fn(),
  };
  const installation = {
    findRepositories: vi.fn().mockResolvedValue([{ id: "42" }]),
  };
  const handler = new TrackedRepositoryActivateHandler(
    repository,
    installation,
    new TrackedRepositoryBuilderFactory(),
    { now: () => now },
  );
  return { handler, repository };
}
const activate = (externalId = "42") =>
  new TrackedRepositoryActivateCommand({ externalId });

describe("TrackedRepositoryActivateHandler", () => {
  it("creates the row the first time, active", async () => {
    const { handler, repository } = setUp();

    const result = await handler.execute(activate());

    const [saved] = repository.save.mock.calls[0]!;
    expect(result).toEqual({ id: saved.id.value });
    expect(saved.toPrimitives()).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7/),
      externalId: "42",
      active: true,
      createdAt: now.toISOString(),
    });
  });

  it("activates the stored one", async () => {
    const existing = stored(false);
    const { handler, repository } = setUp(existing);

    await handler.execute(activate());

    expect(repository.findByExternalId).toHaveBeenCalledWith(
      new TrackedRepositoryExternalIdValueObject("42"),
    );
    expect(repository.save).toHaveBeenCalledWith(existing);
    expect(existing.active.value).toBe(true);
  });

  it("saves nothing when it is already active", async () => {
    const { handler, repository } = setUp(stored(true));

    await handler.execute(activate());

    expect(repository.save).not.toHaveBeenCalled();
  });

  it("fails and stores nothing when the installation does not see the id", async () => {
    const { handler, repository } = setUp();

    await expect(handler.execute(activate("7"))).rejects.toThrow(
      RepositoryNotFoundException,
    );
    expect(repository.save).not.toHaveBeenCalled();
  });

  it.each(["", " ", "a".repeat(256)])("rejects the id %j", (id) => {
    expect(() => activate(id)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });
});
