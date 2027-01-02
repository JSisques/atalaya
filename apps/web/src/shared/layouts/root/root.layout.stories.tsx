import type { Meta } from "@storybook/react-vite";
import { fakeSession } from "@/core/testing/fake-session";
import { RootLayout } from "./root.layout";

export default { component: RootLayout } satisfies Meta<typeof RootLayout>;

export function Default() {
  return <RootLayout />;
}

export function SignedOut() {
  return <RootLayout />;
}

SignedOut.parameters = {
  dependencies: { session: fakeSession({ status: "signed-out" }) },
};
