import { ErrorBoundary } from "@jsisques/react-kit/errors";
import { Button } from "@jsisques/ui-kit";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router";
import { useStore } from "zustand";
import { useDependencies } from "@/core/dependencies/dependencies";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { LanguageSelect } from "@/shared/components/language-select/language-select.component";
import { SessionGate } from "@/shared/components/session-gate/session-gate.component";
import { ThemeToggle } from "@/shared/components/theme-toggle/theme-toggle.component";

const NAV_LINK =
  "flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-accent aria-[current]:bg-secondary aria-[current]:text-foreground md:min-h-9";

export function RootLayout() {
  const { t } = useTranslation();
  const { logger, session } = useDependencies();
  const status = useStore(session.store, (state) => state.status);
  const { reset } = useQueryErrorResetBoundary();
  // Without a session there is no app header: only the controls, over the screen.
  const signedIn = status === "signed-in";

  return (
    <div
      className={
        signedIn
          ? // A page with `data-fill` is as high as the window, and scrolls inside.
            "flex min-h-dvh flex-col gap-4 md:has-data-fill:h-dvh"
          : "flex min-h-dvh flex-col gap-6 p-4"
      }
    >
      <header
        className={
          signedIn
            ? "flex flex-wrap items-center gap-2 border-b px-4 py-3 md:px-6"
            : "flex flex-wrap items-center justify-end gap-2"
        }
      >
        {signedIn && (
          <Link to="/" className="text-lg font-semibold max-md:mr-auto md:mr-3">
            {t("app.name")}
          </Link>
        )}
        {signedIn && (
          <nav
            aria-label={t("navigation.label")}
            className="mr-auto flex gap-0.5"
          >
            <NavLink to="/" end className={NAV_LINK}>
              {t("navigation.board")}
            </NavLink>
            <NavLink to="/projects" className={NAV_LINK}>
              {t("navigation.projects")}
            </NavLink>
            <NavLink to="/settings/repositories" className={NAV_LINK}>
              {t("navigation.settings")}
            </NavLink>
          </nav>
        )}
        <LanguageSelect />
        <ThemeToggle />
        {signedIn && (
          <Button variant="outline" onClick={() => void session.signOut()}>
            {t("session.signOut")}
          </Button>
        )}
      </header>
      <main
        className={
          signedIn
            ? "flex min-h-0 flex-1 flex-col px-4 pb-4 md:px-6"
            : "m-auto w-full max-w-90"
        }
      >
        <SessionGate>
          <ErrorBoundary
            logger={logger}
            onReset={reset}
            fallback={({ error, retry }) => (
              <ErrorMessage error={error} onRetry={retry} />
            )}
          >
            <Outlet />
          </ErrorBoundary>
        </SessionGate>
      </main>
    </div>
  );
}
