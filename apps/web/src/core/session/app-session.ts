import type { ILogger } from "@jsisques/ddd-kit/application";
import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { createSession, type ISession } from "@jsisques/react-kit/session";
import type { QueryClient } from "@tanstack/react-query";
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  AccessTokenResponseDto,
  AuthorizationResponseDto,
  SessionControllerSignInV1Payload,
} from "@/core/api/api.types";

/** Where GitHub sends the user back: the `AUTH_REDIRECT_URI` of the api. */
const CALLBACK_PATH = "/auth/callback";
const RETURN_TO_KEY = "auth.returnTo";

/** What happens to the session outside a screen. */
export interface IActivity {
  readonly error?: unknown;
  /** How to try again what failed. Not for a sign in: its screen has its own button. */
  readonly retry?: (() => void) | undefined;
  /** From the start of a sign in until it finishes or the browser leaves. */
  readonly signingIn?: boolean | undefined;
  /** The server rejected the refresh of a session that was open in this tab. */
  readonly ended?: boolean | undefined;
}

/** The part of `window` that signing in uses. */
export interface IBrowser {
  readonly location: {
    readonly href: string;
    readonly origin: string;
    assign(url: string): void;
  };
  readonly history: Pick<History, "replaceState">;
  readonly sessionStorage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  addEventListener(
    type: "pageshow",
    listener: (event: { readonly persisted: boolean }) => void,
  ): void;
}

export interface IAppSession {
  readonly store: ISession<unknown>["store"];
  readonly activity: Pick<
    StoreApi<IActivity>,
    "getState" | "getInitialState" | "subscribe"
  >;
  /** Finishes a sign in or restores the session. Call it once, before rendering. */
  readonly start: () => Promise<void>;
  /** For `onUnauthorized` of the clients. */
  readonly refresh: () => Promise<boolean>;
  /** Sends the user to GitHub. */
  readonly signIn: () => Promise<void>;
  readonly signOut: () => Promise<void>;
}

export interface IAppSessionOptions {
  readonly queryClient: Pick<QueryClient, "clear">;
  /** A client without `onUnauthorized`. */
  readonly http: IHttpClient;
  readonly browser: IBrowser;
  readonly logger: ILogger;
}

// Each session request waits for the one before, so none can hang.
const timeLimit = () => AbortSignal.timeout(10_000);

/** Only a page of the app, whatever was saved. */
function returnUrl(saved: string | null, origin: string): string {
  if (saved && URL.canParse(saved, origin)) {
    const url = new URL(saved, origin);
    if (url.origin === origin) return url.href;
  }
  return `${origin}/`;
}

/** The session of the app, which signs in through the api. */
export function createAppSession({
  queryClient,
  http,
  browser,
  logger,
}: IAppSessionOptions): IAppSession {
  const session = createSession<SessionControllerSignInV1Payload>({
    queryClient,
    port: {
      signIn: (body) =>
        http.post<AccessTokenResponseDto>("/v1/auth/sign-in", {
          body,
          signal: timeLimit(),
        }),
      refresh: async () => {
        try {
          return await http.post<AccessTokenResponseDto>("/v1/auth/refresh", {
            signal: timeLimit(),
          });
        } catch (error) {
          // After a sign out, or before the first session, there is none to end.
          if (
            error instanceof ProblemDetailsError &&
            error.status === 401 &&
            session.store.getState().status === "signed-in"
          ) {
            activity.setState({ ended: true });
          }
          throw error;
        }
      },
      signOut: () =>
        http.post<void>("/v1/auth/sign-out", { signal: timeLimit() }),
    },
  });
  const activity = createStore<IActivity>(() => ({}));
  // The browser can keep the page as it was when it left for GitHub, and show it again.
  browser.addEventListener("pageshow", ({ persisted }) => {
    if (persisted) activity.setState({ signingIn: false });
  });

  // Never rejects: the error is kept, to be shown.
  async function attempt(
    action: () => Promise<unknown>,
    retry?: () => Promise<unknown>,
  ): Promise<void> {
    activity.setState({}, true);
    try {
      await action();
    } catch (error) {
      logger.log("warn", "The session failed", { error });
      activity.setState(
        { error, retry: retry && (() => void attempt(retry, retry)) },
        true,
      );
    }
  }

  async function authorize() {
    activity.setState({ signingIn: true });
    const { url } = await http.post<AuthorizationResponseDto>(
      "/v1/auth/authorization",
      { signal: timeLimit() },
    );
    browser.sessionStorage.setItem(RETURN_TO_KEY, browser.location.href);
    browser.location.assign(url);
  }

  function start(): Promise<void> {
    const { pathname, searchParams } = new URL(browser.location.href);
    const restore = () => attempt(session.refresh, session.refresh);
    if (pathname !== CALLBACK_PATH) return restore();

    const saved = browser.sessionStorage.getItem(RETURN_TO_KEY);
    browser.sessionStorage.removeItem(RETURN_TO_KEY);
    // Before the request: a code only works once.
    browser.history.replaceState(
      null,
      "",
      returnUrl(saved, browser.location.origin),
    );

    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const refused = searchParams.get("error");
    if (refused) {
      return attempt(async () => {
        throw new ProblemDetailsError({
          type: "about:blank",
          title: "Sign in failed",
          status: 401,
          detail: refused,
          code: "SIGN_IN_FAILED",
        });
      });
    }
    if (code && state) {
      return attempt(async () => {
        activity.setState({ signingIn: true });
        await session.signIn({ code, state });
        activity.setState({ signingIn: false });
      });
    }
    return restore();
  }

  return {
    store: session.store,
    activity,
    start,
    refresh: session.refresh,
    signIn: () => attempt(authorize),
    signOut: () => attempt(session.signOut, session.signOut),
  };
}
