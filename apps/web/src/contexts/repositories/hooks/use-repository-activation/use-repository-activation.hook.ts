import { createQueryKeys } from "@jsisques/react-kit/query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RepositoryListRestResponseDto } from "@/core/api/api.types";
import { useDependencies } from "@/core/dependencies/dependencies";
import {
  activateRepository,
  deactivateRepository,
  type IRepository,
  REPOSITORY_QUERY_RESOURCE,
} from "@/contexts/repositories/api/rest/repository/repository.rest";

/** Activates a repository, or deactivates it, as `active` says. */
export function useRepositoryActivation() {
  const dependencies = useDependencies();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, active }: Pick<IRepository, "id" | "active">) =>
      (active ? activateRepository : deactivateRepository)(dependencies, {
        id,
      }),
    // GitHub takes seconds to give the whole list, and the answer is known.
    onSuccess: async (_, { id, active }) => {
      const queryKey = createQueryKeys(REPOSITORY_QUERY_RESOURCE).list();
      // One that was on its way would bring back the old state.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<RepositoryListRestResponseDto>(
        queryKey,
        (list) =>
          list && {
            items: list.items.map((item) =>
              item.id === id ? { ...item, active } : item,
            ),
          },
      );
    },
  });
}
