import type {
  RepositoryListRestResponseDto,
  RepositoryRestResponseDto,
} from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the repositories in the query keys of the hooks. */
export const REPOSITORY_QUERY_RESOURCE = "repositories";

export type IRepository = RepositoryRestResponseDto;

/** All of them: the API does not paginate. */
export function findRepositories(
  { http = httpClient }: Pick<IDependencies, "http">,
  signal: AbortSignal,
): Promise<RepositoryListRestResponseDto> {
  return http.get<RepositoryListRestResponseDto>("/v1/repositories", {
    signal,
  });
}

export async function activateRepository(
  { http = httpClient }: Pick<IDependencies, "http">,
  { id }: Pick<IRepository, "id">,
): Promise<void> {
  await http.put(`/v1/repositories/${encodeURIComponent(id)}/activation`);
}

export async function deactivateRepository(
  { http = httpClient }: Pick<IDependencies, "http">,
  { id }: Pick<IRepository, "id">,
): Promise<void> {
  await http.delete(`/v1/repositories/${encodeURIComponent(id)}/activation`);
}
