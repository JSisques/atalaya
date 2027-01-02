import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { createQueryClient } from "@jsisques/react-kit/query";
import { describe, expect, it, vi } from "vitest";
import { createAppSession } from "./app-session";

const ORIGIN = "http://localhost:5173";

const problem = (status: number, code: string) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

/** A tab at `href`, and the api answering by path. */
function setup(
  href: string,
  answers: Record<string, () => unknown> = {},
  saved?: string,
) {
  const storage = new Map(saved ? [["auth.returnTo", saved]] : []);
  const browser = {
    location: { href, origin: ORIGIN, assign: vi.fn() },
    history: { replaceState: vi.fn() },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
    },
  };
  const post = vi.fn<
    (path: string, options?: { body?: unknown }) => Promise<unknown>
  >(async (path) => answers[path]?.());
  const log = vi.fn();
  const listeners: ((event: { persisted: boolean }) => void)[] = [];
  const session = createAppSession({
    queryClient: createQueryClient(),
    http: { post } as unknown as IHttpClient,
    browser: {
      ...browser,
      addEventListener: (_type, listener) => void listeners.push(listener),
    },
    logger: { log },
  });
  const paths = () => post.mock.calls.map(([path]) => path);
  const status = () => session.store.getState().status;
  const activity = () => session.activity.getState();
  const showPage = (persisted: boolean) =>
    listeners.forEach((listener) => listener({ persisted }));
  return {
    session,
    browser,
    storage,
    post,
    paths,
    status,
    activity,
    showPage,
    log,
  };
}

const token = () => ({ accessToken: "token" });

describe("createAppSession", () => {
  it("restores the session when the app starts", async () => {
    const { session, browser, paths, status } = setup(`${ORIGIN}/items`, {
      "/v1/auth/refresh": token,
    });

    await session.start();

    expect(paths()).toEqual(["/v1/auth/refresh"]);
    expect(session.store.getState().accessToken).toBe("token");
    expect(status()).toBe("signed-in");
    expect(browser.history.replaceState).not.toHaveBeenCalled();
  });

  it("is signed out when there is no session to restore", async () => {
    const { session, status, activity } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": () => {
        throw problem(401, "UNAUTHENTICATED");
      },
    });

    await session.start();

    expect(status()).toBe("signed-out");
    expect(activity().error).toBeUndefined();
  });

  it("keeps the error of a restoration that fails, and tries it again", async () => {
    const error = problem(503, "PROVIDER_UNAVAILABLE");
    const refresh = vi
      .fn()
      .mockImplementationOnce(() => {
        throw error;
      })
      .mockImplementation(token);
    const { session, status, activity, log } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": refresh,
    });

    await session.start();
    expect(activity().error).toBe(error);
    expect(log.mock.calls).toEqual([["warn", "The session failed", { error }]]);

    activity().retry!();
    await vi.waitFor(() => expect(status()).toBe("signed-in"));
    expect(activity().error).toBeUndefined();
  });

  it("sends the user to GitHub, and remembers where they were", async () => {
    const { session, browser, storage } = setup(`${ORIGIN}/?page=2`, {
      "/v1/auth/authorization": () => ({ url: "https://idp.example/login" }),
    });

    await session.signIn();

    expect(browser.location.assign).toHaveBeenCalledWith(
      "https://idp.example/login",
    );
    expect(storage.get("auth.returnTo")).toBe(`${ORIGIN}/?page=2`);
  });

  it("signs in with the code of the callback, and goes back", async () => {
    const { session, browser, storage, post, status } = setup(
      `${ORIGIN}/auth/callback?code=c&state=s`,
      { "/v1/auth/sign-in": token },
      `${ORIGIN}/?page=2`,
    );

    const started = session.start();
    // Before anything renders, and before anyone can reload with a used code.
    expect(browser.history.replaceState).toHaveBeenCalledWith(
      null,
      "",
      `${ORIGIN}/?page=2`,
    );
    await started;

    expect(post).toHaveBeenCalledOnce();
    expect(post.mock.calls[0]).toMatchObject([
      "/v1/auth/sign-in",
      { body: { code: "c", state: "s" } },
    ]);
    expect(status()).toBe("signed-in");
    expect(storage.size).toBe(0);
  });

  it.each([
    "//evil.example/items",
    "https://evil.example/items",
    "/\\evil.example",
  ])("never goes back to another origin: %s", async (saved) => {
    const { session, browser } = setup(
      `${ORIGIN}/auth/callback?code=c&state=s`,
      { "/v1/auth/sign-in": token },
      saved,
    );

    await session.start();

    expect(browser.history.replaceState).toHaveBeenCalledWith(
      null,
      "",
      `${ORIGIN}/`,
    );
  });

  it.each([
    ["the user cancels", "?error=access_denied&state=s", "SIGN_IN_FAILED"],
    ["the api refuses", "?code=used&state=s", "UNAUTHENTICATED"],
    ["the account is another", "?code=c&state=s", "ACCOUNT_NOT_ALLOWED"],
  ])(
    "keeps the error when %s, and can sign in again",
    async (_name, query, code) => {
      const { session, paths, activity } = setup(
        `${ORIGIN}/auth/callback${query}`,
        {
          "/v1/auth/sign-in": () => {
            throw problem(code === "ACCOUNT_NOT_ALLOWED" ? 403 : 401, code);
          },
          "/v1/auth/authorization": () => ({ url: "https://idp.example" }),
        },
      );

      await session.start();
      expect(activity().error).toMatchObject({ code });
      expect(activity().signingIn).toBeFalsy();
      // The sign in screen has its own buttons.
      expect(activity().retry).toBeUndefined();

      await session.signIn();
      expect(paths().at(-1)).toBe("/v1/auth/authorization");
      expect(activity().error).toBeUndefined();
    },
  );

  it("is signing in while it finishes the callback", async () => {
    const { session, activity } = setup(
      `${ORIGIN}/auth/callback?code=c&state=s`,
      { "/v1/auth/sign-in": token },
    );

    const started = session.start();
    expect(activity().signingIn).toBe(true);
    await started;

    expect(activity().signingIn).toBeFalsy();
  });

  it("is signing in until the browser comes back to the page", async () => {
    const { session, activity, showPage } = setup(`${ORIGIN}/`, {
      "/v1/auth/authorization": () => ({ url: "https://idp.example" }),
    });

    await session.signIn();
    expect(activity().signingIn).toBe(true);
    // The first load of a page, not the one that the browser kept.
    showPage(false);
    expect(activity().signingIn).toBe(true);
    showPage(true);
    expect(activity().signingIn).toBeFalsy();
  });

  it("stops signing in when the api does not start it", async () => {
    const error = problem(500, "INTERNAL_ERROR");
    const { session, activity } = setup(`${ORIGIN}/`, {
      "/v1/auth/authorization": () => {
        throw error;
      },
    });

    await session.signIn();

    expect(activity()).toEqual({ error });
  });

  /** A tab with an open session, whose next refresh does `next`. */
  async function openSession(next: () => unknown) {
    const refresh = vi.fn().mockImplementationOnce(token);
    refresh.mockImplementation(next);
    const tab = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": refresh,
      "/v1/auth/authorization": () => ({ url: "https://idp.example" }),
    });
    await tab.session.start();
    return tab;
  }

  const rejected = () => {
    throw problem(401, "UNAUTHENTICATED");
  };

  it("says that the session ended when the server rejects the refresh", async () => {
    const { session, status, activity } = await openSession(rejected);

    await expect(session.refresh()).resolves.toBe(false);

    expect(status()).toBe("signed-out");
    expect(activity().ended).toBe(true);

    await session.signIn();
    expect(activity().ended).toBeFalsy();
  });

  it("does not say that it ended when the server fails", async () => {
    const { session, status, activity } = await openSession(() => {
      throw problem(503, "PROVIDER_UNAVAILABLE");
    });

    await expect(session.refresh()).rejects.toThrow();

    expect(status()).toBe("signed-in");
    expect(activity().ended).toBeFalsy();
  });

  it("does not say that it ended after the user signs out", async () => {
    let reject = () => {};
    const { session, activity, paths } = await openSession(
      () =>
        new Promise((_resolve, fail) => {
          reject = () => fail(problem(401, "UNAUTHENTICATED"));
        }),
    );

    const refreshed = session.refresh();
    await vi.waitFor(() => expect(paths()).toHaveLength(2));
    const signedOut = session.signOut();
    reject();
    await Promise.all([refreshed, signedOut]);

    expect(activity().ended).toBeFalsy();
  });

  it("does not say that it ended on a visit without a session", async () => {
    const { session, activity } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": rejected,
    });

    await session.start();

    expect(activity().ended).toBeFalsy();
  });

  it("signs out, also when the server fails, which it says", async () => {
    const error = problem(500, "INTERNAL_ERROR");
    const { session, paths, status, activity } = setup(`${ORIGIN}/`, {
      "/v1/auth/refresh": token,
      "/v1/auth/sign-out": () => {
        throw error;
      },
    });
    await session.start();

    await session.signOut();

    expect(paths().at(-1)).toBe("/v1/auth/sign-out");
    expect(status()).toBe("signed-out");
    expect(activity().error).toBe(error);
    expect(activity().retry).toBeDefined();
  });
});
