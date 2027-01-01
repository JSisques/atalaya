import { createQueryKeys } from "@jsisques/react-kit/query";
import { useQuery } from "@tanstack/react-query";
import { useDependencies } from "@/core/dependencies/dependencies";
import {
  findRepositories,
  REPOSITORY_QUERY_RESOURCE,
} from "@/contexts/repositories/api/rest/repository/repository.rest";

export function useRepositoryList() {
  const dependencies = useDependencies();

  return useQuery({
    queryKey: createQueryKeys(REPOSITORY_QUERY_RESOURCE).list(),
    queryFn: ({ signal }) => findRepositories(dependencies, signal),
  });
}
