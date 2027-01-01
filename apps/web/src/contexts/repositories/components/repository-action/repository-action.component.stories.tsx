import type { Meta } from "@storybook/react-vite";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { RepositoryAction } from "./repository-action.component";

export default {
  component: RepositoryAction,
  parameters: { dependencies: fakeRepositoryClient() },
} satisfies Meta<typeof RepositoryAction>;

export function Pending() {
  return (
    <RepositoryAction
      repository={{ id: "1", name: "api", active: false }}
      onAct={() => {}}
    />
  );
}

export function Active() {
  return (
    <RepositoryAction
      repository={{ id: "1", name: "api", active: true }}
      onAct={() => {}}
    />
  );
}
