import { inspect } from "node:util";
import { type EntityManager, LockMode } from "@mikro-orm/core";
import { describe, expect, it, vi } from "vitest";
import type { IAuthConfig } from "@/core/config/auth-config";
import type { GithubSignIn, IGithubUserToken } from "./github-sign-in";
import { GithubSignInRequiredException } from "./github-sign-in-required.exception";
import { GithubTokenStore } from "./github-token-store";

const now = new Date("2026-02-03T04:05:06.000Z");
const config = { ownerId: "7", clientSecret: "secret" } as IAuthConfig;
const token = (props: Partial<IGithubUserToken> = {}): IGithubUserToken => ({
  accessToken: "ghu_first",
  refreshToken: "ghr_first",
  expiresIn: 28_800,
  ...props,
});

function setUp(secret = config.clientSecret) {
  let row: Record<string, unknown> | null = null;
  const em = {
    upsert: vi.fn((_, data: Record<string, unknown>) => {
      row = data;
    }),
    findOne: vi.fn(async () => row),
    nativeUpdate: vi.fn((_, __, data: Record<string, unknown>) => {
      row = { ...row, ...data };
    }),
    nativeDelete: vi.fn(() => {
      row = null;
    }),
    fork: () => ({
      transactional: (work: (inner: unknown) => unknown) => work(em),
    }),
  };
  const github = { refresh: vi.fn() };
  const clock = { time: now, now: () => clock.time };
  const store = (clientSecret: string) =>
    new GithubTokenStore(
      em as unknown as EntityManager,
      { ...config, clientSecret },
      github as unknown as GithubSignIn,
      clock,
    );
  return { em, github, clock, store: store(secret), other: store("other") };
}
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

describe("GithubTokenStore", () => {
  it("keeps the tokens of the owner encrypted, each time with another IV", async () => {
    const { em, store } = setUp();

    await store.keep(token());
    await store.keep(token());

    const [first, second] = em.upsert.mock.calls.map(([, data]) => data);
    expect(first).toMatchObject({ userId: "7", expiresAt: later(28_800) });
    expect(inspect([first, second])).not.toMatch(/gh[ur]_/);
    expect(first!["accessToken"]).not.toBe(second!["accessToken"]);
    await expect(store.accessToken()).resolves.toBe("ghu_first");
  });

  it("keeps a token that does not expire", async () => {
    const { em, store, clock } = setUp();

    await store.keep(token({ refreshToken: null, expiresIn: null }));
    clock.time = later(1_000_000_000);

    expect(em.upsert.mock.calls[0]![1]).toMatchObject({
      refreshToken: null,
      expiresAt: null,
    });
    await expect(store.accessToken()).resolves.toBe("ghu_first");
  });

  it("refreshes a token that ends in under a minute, and stores the new ones", async () => {
    const { store, github, clock, em } = setUp();
    await store.keep(token());
    github.refresh.mockResolvedValue(
      token({ accessToken: "ghu_next", refreshToken: "ghr_next" }),
    );

    clock.time = later(28_800 - 60);
    await expect(store.accessToken()).resolves.toBe("ghu_first");
    expect(github.refresh).not.toHaveBeenCalled();
    clock.time = later(28_800 - 59);
    await expect(store.accessToken()).resolves.toBe("ghu_next");

    expect(github.refresh).toHaveBeenCalledWith("ghr_first");
    expect(em.findOne).toHaveBeenLastCalledWith(
      expect.anything(),
      { userId: "7" },
      { lockMode: LockMode.PESSIMISTIC_WRITE },
    );
    await expect(store.accessToken()).resolves.toBe("ghu_next");
    expect(github.refresh).toHaveBeenCalledTimes(1);
  });

  it("uses a token with no refresh token until it ends", async () => {
    const { store, clock } = setUp();
    await store.keep(token({ refreshToken: null }));

    clock.time = later(28_799);
    await expect(store.accessToken()).resolves.toBe("ghu_first");
    clock.time = later(28_800);
    await expect(store.accessToken()).rejects.toThrow(
      GithubSignInRequiredException,
    );
  });

  it("asks to sign in when there is no token", async () => {
    const { store } = setUp();

    await expect(store.accessToken()).rejects.toThrow(
      GithubSignInRequiredException,
    );
  });

  it("asks to sign in when it cannot decrypt the token", async () => {
    const { store, other } = setUp();
    await store.keep(token());

    await expect(other.accessToken()).rejects.toThrow(
      GithubSignInRequiredException,
    );
  });

  it("forgets the token of the owner", async () => {
    const { store, em } = setUp();

    await store.forget();

    expect(em.nativeDelete).toHaveBeenCalledWith(expect.anything(), {
      userId: "7",
    });
  });
});
