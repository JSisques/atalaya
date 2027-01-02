import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { describe, expect, it, vi } from "vitest";
import { ProjectFindAllQuery } from "@/contexts/projects/application/queries/project-find-all/project-find-all.query";
import { ProjectRestMapper } from "@/contexts/projects/transport/rest/mappers/project-rest/project-rest.mapper";
import { ProjectController } from "./project.controller";

describe("ProjectController", () => {
  it("asks for the projects", async () => {
    const ask = vi.fn().mockResolvedValue(new PaginatedResult([], 0, 1, 0));
    const controller = new ProjectController(
      { ask } as unknown as IQueryBus,
      new ProjectRestMapper(),
    );

    await expect(controller.find()).resolves.toEqual({ items: [] });

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(ProjectFindAllQuery);
  });
});
