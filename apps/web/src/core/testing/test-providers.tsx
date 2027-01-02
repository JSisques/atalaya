import { createQueryClient } from "@jsisques/react-kit/query";
import { ToastProvider } from "@jsisques/ui-kit";
import { QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { MemoryRouter } from "react-router";
import {
  DependenciesProvider,
  type IDependencies,
} from "@/core/dependencies/dependencies";
import { fakeSession } from "@/core/testing/fake-session";

export interface ITestProvidersProps {
  readonly dependencies?: Partial<IDependencies> | undefined;
  readonly url?: string | undefined;
  readonly children: ReactNode;
}

/** What the specs and the stories render around a component. */
export function TestProviders({
  dependencies,
  url = "/",
  children,
}: ITestProvidersProps) {
  const { t } = useTranslation();
  const [queryClient] = useState(() =>
    createQueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [value] = useState(
    () =>
      ({
        logger: { log() {} },
        session: fakeSession(),
        ...dependencies,
      }) as IDependencies,
  );

  return (
    <QueryClientProvider client={queryClient}>
      <DependenciesProvider value={value}>
        <ToastProvider
          label={t("notifications.label")}
          closeLabel={t("notifications.close")}
        >
          <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
        </ToastProvider>
      </DependenciesProvider>
    </QueryClientProvider>
  );
}
