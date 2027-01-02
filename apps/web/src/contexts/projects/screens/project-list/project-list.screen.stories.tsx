import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { Meta } from "@storybook/react-vite";
import { fakeProjectClient } from "@/contexts/projects/utils/fake-project-client/fake-project-client.util";
import { ProjectListScreen } from "./project-list.screen";

const project = {
  id: "1",
  name: "api",
  url: "https://github.example/acme/api",
  currentVersion: null,
  releases: [],
  tags: [],
};

export default {
  component: ProjectListScreen,
  parameters: {
    dependencies: fakeProjectClient({
      find: async () => ({ items: [project] }),
    }),
  },
} satisfies Meta<typeof ProjectListScreen>;

export function Default() {
  return <ProjectListScreen />;
}

export function NoProjects() {
  return <ProjectListScreen />;
}

NoProjects.parameters = { dependencies: fakeProjectClient() };

export function GitHubUnavailable() {
  return <ProjectListScreen />;
}

GitHubUnavailable.parameters = {
  dependencies: fakeProjectClient({
    find: async () => {
      throw new ProblemDetailsError({
        type: "about:blank",
        title: "Service Unavailable",
        status: 503,
        detail: "GitHub does not answer",
        code: "GITHUB_UNAVAILABLE",
      });
    },
  }),
};
