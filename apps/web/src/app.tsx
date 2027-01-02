import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import { BoardScreen } from "@/contexts/board/screens/board/board.screen";
import { RepositoryListScreen } from "@/contexts/repositories/screens/repository-list/repository-list.screen";
import {
  DependenciesProvider,
  type IDependencies,
} from "@/core/dependencies/dependencies";
import { RootLayout } from "@/shared/layouts/root/root.layout";

export interface IAppProps {
  readonly dependencies: IDependencies;
  readonly queryClient: QueryClient;
}

export function App({ dependencies, queryClient }: IAppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <DependenciesProvider value={dependencies}>
        <BrowserRouter>
          <Routes>
            <Route element={<RootLayout />}>
              <Route index element={<BoardScreen />} />
              <Route
                path="settings/repositories"
                element={<RepositoryListScreen />}
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </DependenciesProvider>
    </QueryClientProvider>
  );
}
