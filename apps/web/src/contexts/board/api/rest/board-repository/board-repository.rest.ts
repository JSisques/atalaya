import type { RepositoryListRestResponseDto } from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** The repositories where an issue can be created: the board cannot import the ones of `repositories`. */
export function findBoardRepositories(
  { http = httpClient }: Pick<IDependencies, "http">,
  signal: AbortSignal,
): Promise<RepositoryListRestResponseDto> {
  return http.get<RepositoryListRestResponseDto>("/v1/repositories", {
    signal,
  });
}
