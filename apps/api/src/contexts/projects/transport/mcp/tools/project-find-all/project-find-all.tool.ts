import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { validateInput } from "@jsisques/ddd-kit/transport";
import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { PROJECT_PERMISSIONS } from "@/contexts/projects/application/constants/project-permissions/project-permissions.constants";
import { ProjectFindAllQuery } from "@/contexts/projects/application/queries/project-find-all/project-find-all.query";
import type { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import { ProjectMcpMapper } from "@/contexts/projects/transport/mcp/mappers/project-mcp/project-mcp.mapper";
import { projectFindAllSchema } from "@/contexts/projects/transport/mcp/schemas/project-find-all/project-find-all.schema";

@RequirePermissions(PROJECT_PERMISSIONS.read)
@McpTool()
export class ProjectFindAllTool implements IMcpTool<
  PaginatedResult<ProjectViewModel>
> {
  readonly name = "project-find-all";
  readonly description =
    "Finds the projects, by name, each one with its releases and tags, newest first. " +
    "Its currentVersion is the newest full release; else the newest prerelease; " +
    "else the newest tag; null with none. The releases and tags are read from GitHub every hour";
  readonly inputSchema = z.toJSONSchema(projectFindAllSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: ProjectMcpMapper) {}

  async createMessage(input: unknown) {
    await validateInput(projectFindAllSchema, input);
    return new ProjectFindAllQuery();
  }

  serializeResult(result: PaginatedResult<ProjectViewModel>): string {
    return JSON.stringify(this.mapper.toResponses(result));
  }
}
