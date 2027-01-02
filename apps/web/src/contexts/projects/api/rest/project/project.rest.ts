import type { ProjectListRestResponseDto } from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Names the projects in the query keys of the hooks. */
export const PROJECT_QUERY_RESOURCE = "projects";

/** All of them: the API does not paginate. */
export function findProjects(
  { http = httpClient }: Pick<IDependencies, "http">,
  signal: AbortSignal,
): Promise<ProjectListRestResponseDto> {
  return http.get<ProjectListRestResponseDto>("/v1/projects", { signal });
}
