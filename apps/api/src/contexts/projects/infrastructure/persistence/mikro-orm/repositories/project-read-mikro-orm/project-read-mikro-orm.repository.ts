import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { IProjectRelease } from "@/contexts/projects/domain/interfaces/project-release/project-release.interface";
import type { IProjectTag } from "@/contexts/projects/domain/interfaces/project-tag/project-tag.interface";
import type { IProjectReadRepository } from "@/contexts/projects/domain/repositories/project-read/project-read.repository";
import { ProjectReleaseEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-release/project-release.entity";
import { ProjectTagEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-tag/project-tag.entity";
import { ProjectMapper } from "@/contexts/projects/infrastructure/persistence/mikro-orm/mappers/project/project.mapper";

@Injectable()
export class ProjectReadMikroOrmRepository implements IProjectReadRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly mapper: ProjectMapper,
  ) {}

  async findReleases(): Promise<IProjectRelease[]> {
    const records = await this.em.fork().find(ProjectReleaseEntity, {});
    return records.map((record) => this.mapper.toRelease(record));
  }

  async findTags(): Promise<IProjectTag[]> {
    const records = await this.em.fork().find(ProjectTagEntity, {});
    return records.map((record) => this.mapper.toTag(record));
  }
}
