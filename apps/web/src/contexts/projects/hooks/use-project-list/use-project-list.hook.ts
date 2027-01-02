import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQuery } from "@tanstack/react-query";
import { useDependencies } from "@/core/dependencies/dependencies";
import {
  findProjects,
  PROJECT_QUERY_RESOURCE,
} from "@/contexts/projects/api/rest/project/project.rest";

export function useProjectList() {
  const dependencies = useDependencies();

  return useQuery({
    queryKey: createQueryKeys(PROJECT_QUERY_RESOURCE).list(),
    queryFn: ({ signal }) => findProjects(dependencies, signal),
  });
}
