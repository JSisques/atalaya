import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { Meta } from "@storybook/react-vite";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { RepositoryListScreen } from "./repository-list.screen";

function dependencies(active: boolean) {
  const repository = {
    url: "https://github.example/acme/api",
    private: false,
    fork: false,
    pushedAt: "2026-01-02T03:04:05.000Z",
  };
  return fakeRepositoryClient({
    find: async () => ({
      items: [
        { ...repository, id: "1", name: "api", active },
        { ...repository, id: "2", name: "docs", active: false },
      ],
    }),
  });
}

export default {
  component: RepositoryListScreen,
  parameters: { dependencies: dependencies(true) },
} satisfies Meta<typeof RepositoryListScreen>;

export function Default() {
  return <RepositoryListScreen />;
}

export function FirstVisit() {
  return <RepositoryListScreen />;
}

FirstVisit.parameters = { dependencies: dependencies(false) };

export function NotConnected() {
  return <RepositoryListScreen />;
}

NotConnected.parameters = {
  dependencies: fakeRepositoryClient({
    find: async () => {
      throw new ProblemDetailsError({
        type: "about:blank",
        title: "Service Unavailable",
        status: 503,
        detail: "Not connected",
        code: "GITHUB_APP_NOT_CONNECTED",
      });
    },
  }),
};
