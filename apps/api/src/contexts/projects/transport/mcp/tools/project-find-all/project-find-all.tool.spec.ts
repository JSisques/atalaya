import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it, vi } from "vitest";
import { ProjectFindAllQuery } from "@/contexts/projects/application/queries/project-find-all/project-find-all.query";
import { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import { ProjectMcpMapper } from "@/contexts/projects/transport/mcp/mappers/project-mcp/project-mcp.mapper";
import { ProjectFindAllTool } from "./project-find-all.tool";

const name = "project-find-all";
const found = new ProjectViewModel({
  id: "1",
  name: "app",
  url: "https://github.example/acme/app",
  releases: [],
  tags: [],
});

function setUp() {
  const ask = vi.fn().mockResolvedValue(new PaginatedResult([found], 1, 1, 1));
  const registry = new McpToolRegistry(
    {} as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  registry.register(new ProjectFindAllTool(new ProjectMcpMapper()));
  return { ask, registry };
}

describe("ProjectFindAllTool", () => {
  it("asks for the projects and answers what it finds", async () => {
    const { ask, registry } = setUp();

    const answer = await registry.dispatch(name, {});

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(ProjectFindAllQuery);
    expect(JSON.parse(answer)).toEqual([
      expect.objectContaining({ id: "1", currentVersion: null }),
    ]);
  });

  it("rejects an argument, which it does not have", async () => {
    const { ask, registry } = setUp();

    await expect(registry.dispatch(name, { project: "app" })).rejects.toThrow(
      InvalidRequestException,
    );
    expect(ask).not.toHaveBeenCalled();
  });
});
