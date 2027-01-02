import type { IProjectRelease } from "@/contexts/projects/domain/interfaces/project-release/project-release.interface";
import type { IProjectTag } from "@/contexts/projects/domain/interfaces/project-tag/project-tag.interface";

export const PROJECT_READ_REPOSITORY_TOKEN = Symbol(
  "PROJECT_READ_REPOSITORY_TOKEN",
);

/** What the projects read, all of it of active repositories. */
export interface IProjectReadRepository {
  findReleases(): Promise<IProjectRelease[]>;
  findTags(): Promise<IProjectTag[]>;
}
