import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import type { ProjectListRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-list-rest-response/project-list-rest.response.dto";
import type { ProjectRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-rest-response/project-rest.response.dto";

@Injectable()
export class ProjectRestMapper {
  toListResponse(
    result: PaginatedResult<ProjectViewModel>,
  ): ProjectListRestResponseDto {
    return { items: result.items.map((item) => this.toResponse(item)) };
  }

  private toResponse(project: ProjectViewModel): ProjectRestResponseDto {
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
