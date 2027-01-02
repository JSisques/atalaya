import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import type { ProjectMcpResponseDto } from "@/contexts/projects/transport/mcp/dtos/project-mcp-response/project-mcp.response.dto";

@Injectable()
export class ProjectMcpMapper {
  toResponses(
    result: PaginatedResult<ProjectViewModel>,
  ): ProjectMcpResponseDto[] {
    return result.items.map((item) => this.toResponse(item));
  }

  private toResponse(project: ProjectViewModel): ProjectMcpResponseDto {
    const current = project.currentVersion;
    return {
      id: project.id,
      name: project.name,
      url: project.url,
      currentVersion: current
        ? {
            tag: current.tag,
            url: current.url,
            date: current.date.toISOString(),
          }
        : null,
      releases: project.releases.map((release) => ({
        tag: release.tag,
        name: release.name,
        prerelease: release.prerelease,
        url: release.url,
        publishedAt: release.publishedAt.toISOString(),
      })),
      tags: project.tags.map((tag) => ({
        name: tag.name,
        url: tag.url,
        taggedAt: tag.taggedAt.toISOString(),
      })),
    };
  }
}
