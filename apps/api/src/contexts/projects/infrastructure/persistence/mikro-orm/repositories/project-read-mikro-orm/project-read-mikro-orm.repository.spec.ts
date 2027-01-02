import { describe, expect, it, vi } from "vitest";
import type { EntityManager } from "@mikro-orm/postgresql";
import { ProjectReleaseEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-release/project-release.entity";
import { ProjectTagEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-tag/project-tag.entity";
import { ProjectMapper } from "@/contexts/projects/infrastructure/persistence/mikro-orm/mappers/project/project.mapper";
import { ProjectReadMikroOrmRepository } from "./project-read-mikro-orm.repository";

describe("ProjectReadMikroOrmRepository", () => {
  const find = vi.fn().mockResolvedValue([]);
  const repository = new ProjectReadMikroOrmRepository(
    { fork: () => ({ find }) } as unknown as EntityManager,
    new ProjectMapper(),
  );

  it("finds the releases", async () => {
    await expect(repository.findReleases()).resolves.toEqual([]);

    expect(find).toHaveBeenLastCalledWith(ProjectReleaseEntity, {});
  });

  it("finds the tags", async () => {
    await expect(repository.findTags()).resolves.toEqual([]);

    expect(find).toHaveBeenLastCalledWith(ProjectTagEntity, {});
  });
});
