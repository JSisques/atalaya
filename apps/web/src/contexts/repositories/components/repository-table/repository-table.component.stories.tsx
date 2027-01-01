import type { Meta } from "@storybook/react-vite";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { RepositoryTable } from "./repository-table.component";

export default {
  component: RepositoryTable,
  parameters: { dependencies: fakeRepositoryClient() },
} satisfies Meta<typeof RepositoryTable>;

export function Default() {
  const repository = {
    url: "https://github.example/acme/api",
    private: false,
    pushedAt: "2026-01-02T03:04:05.000Z",
  };

  return (
    <RepositoryTable
      repositories={[
        { ...repository, id: "1", name: "api", fork: false, active: true },
        { ...repository, id: "2", name: "docs", fork: true, active: false },
      ]}
      onAct={() => {}}
    />
  );
}
