import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Query } from "@jsisques/ddd-kit/application";
import type { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";

export class ProjectFindAllQuery extends Query<
  PaginatedResult<ProjectViewModel>
> {}
