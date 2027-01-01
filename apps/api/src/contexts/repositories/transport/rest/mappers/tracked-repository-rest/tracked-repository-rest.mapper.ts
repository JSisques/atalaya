import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { RepositoryViewModel } from "@/contexts/repositories/domain/view-models/repository/repository.view-model";
import { RepositoryListRestResponseDto } from "@/contexts/repositories/transport/rest/dtos/repository-list-rest-response/repository-list-rest.response.dto";
import { RepositoryRestResponseDto } from "@/contexts/repositories/transport/rest/dtos/repository-rest-response/repository-rest.response.dto";

@Injectable()
export class TrackedRepositoryRestMapper {
  toListResponse(
    result: PaginatedResult<RepositoryViewModel>,
  ): RepositoryListRestResponseDto {
    return {
      items: result.items.map((repository) => this.toResponse(repository)),
    };
  }

  private toResponse(
    repository: RepositoryViewModel,
  ): RepositoryRestResponseDto {
    return {
      id: repository.id,
      name: repository.name,
      url: repository.url,
      private: repository.private,
      fork: repository.fork,
      pushedAt: repository.pushedAt?.toISOString() ?? null,
      active: repository.active,
    };
  }
}
