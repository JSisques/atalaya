import { ToastProvider } from "@jsisques/ui-kit";
import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { BrowserRouter, Route, Routes } from "react-router";
import { BoardScreen } from "@/contexts/board/screens/board/board.screen";
import { ProjectListScreen } from "@/contexts/projects/screens/project-list/project-list.screen";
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
  const { t } = useTranslation();

  return (
    <QueryClientProvider client={queryClient}>
      <DependenciesProvider value={dependencies}>
        <ToastProvider
          label={t("notifications.label")}
          closeLabel={t("notifications.close")}
        >
          <BrowserRouter>
            <Routes>
              <Route element={<RootLayout />}>
                <Route index element={<BoardScreen />} />
                <Route path="projects" element={<ProjectListScreen />} />
                <Route
                  path="settings/repositories"
                  element={<RepositoryListScreen />}
                />
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </DependenciesProvider>
    </QueryClientProvider>
  );
}
