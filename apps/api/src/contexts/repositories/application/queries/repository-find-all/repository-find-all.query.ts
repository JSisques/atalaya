import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Query } from "@jsisques/ddd-kit/application";
import type { RepositoryViewModel } from "@/contexts/repositories/domain/view-models/repository/repository.view-model";

export class RepositoryFindAllQuery extends Query<
  PaginatedResult<RepositoryViewModel>
> {}
