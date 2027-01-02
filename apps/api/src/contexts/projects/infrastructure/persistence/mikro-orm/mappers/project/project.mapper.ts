import type { InferEntity } from "@mikro-orm/core";
import { Injectable } from "@nestjs/common";
import type { IProjectRelease } from "@/contexts/projects/domain/interfaces/project-release/project-release.interface";
import type { IProjectTag } from "@/contexts/projects/domain/interfaces/project-tag/project-tag.interface";
import type { ProjectReleaseEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-release/project-release.entity";
import type { ProjectTagEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-tag/project-tag.entity";

@Injectable()
export class ProjectMapper {
  toRelease(record: InferEntity<typeof ProjectReleaseEntity>): IProjectRelease {
    return {
      repositoryId: record.repositoryId,
      tag: record.tag,
      name: record.name ?? null,
      prerelease: record.prerelease,
      url: record.url,
      publishedAt: record.publishedAt,
    };
  }

  toTag(record: InferEntity<typeof ProjectTagEntity>): IProjectTag {
    return {
      repositoryId: record.repositoryId,
      name: record.name,
      taggedAt: record.taggedAt,
    };
  }
}
