import { generateKeyPairSync } from "node:crypto";
import { inspect } from "node:util";
import { jwtVerify } from "jose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GithubAppNotConnectedException } from "@/contexts/repositories/domain/exceptions/github-app-not-connected/github-app-not-connected.exception";
import { GithubUnavailableException } from "@/contexts/repositories/domain/exceptions/github-unavailable/github-unavailable.exception";
import { InstallationGithubAdapter } from "./installation-github.adapter";

const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const adapter = new InstallationGithubAdapter({
  appId: "123",
  privateKey,
  apiUrl: "https://github.example",
  url: "https://github.example",
});
const TOKEN = "ghs_installationToken";

const repository = (id: number) => ({
  id,
  name: `sample-${id}`,
  html_url: `https://github.example/acme/sample-${id}`,
  private: id % 2 === 0,
  fork: false,
  pushed_at: id === 1 ? null : "2026-01-01T00:00:00Z",
});
const json = (body: unknown, status = 200) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
  });

interface IAnswers {
  installations?: () => Response;
  token?: () => Response;
  page?: (page: number) => Response;
}

/** What GitHub answers to each request; each test changes what it needs. */
function github({
  installations = () => json([{ id: 7, suspended_at: null }]),
  token = () => json({ token: TOKEN }, 201),
  page = () => json({ total_count: 1, repositories: [repository(1)] }),
}: IAnswers = {}) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    (url) => {
      const { pathname, searchParams } = new URL(url);
      return Promise.resolve(
        pathname === "/app/installations"
          ? installations()
          : pathname === "/app/installations/7/access_tokens"
            ? token()
            : page(Number(searchParams.get("page"))),
      );
    },
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const failure = () =>
  adapter.findRepositories().then(
    () => expect.fail("it did not fail"),
    (error: unknown) => error as Error,
  );

describe("InstallationGithubAdapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reads every page of the repositories of the installation", async () => {
    const all = Array.from({ length: 120 }, (_, index) =>
      repository(index + 1),
    );
    const fetch = github({
      page: (page) =>
        json({
          total_count: 120,
          repositories: all.slice((page - 1) * 100, page * 100),
        }),
    });

    const found = await adapter.findRepositories();

    expect(found).toHaveLength(120);
    expect(found[0]).toEqual({
      id: "1",
      name: "sample-1",
      url: "https://github.example/acme/sample-1",
      private: false,
      fork: false,
      pushedAt: null,
    });
    expect(fetch.mock.calls.map(([url, init]) => [init.method, url])).toEqual([
      ["GET", "https://github.example/app/installations"],
      ["POST", "https://github.example/app/installations/7/access_tokens"],
      [
        "GET",
        "https://github.example/installation/repositories?per_page=100&page=1",
      ],
      [
        "GET",
        "https://github.example/installation/repositories?per_page=100&page=2",
      ],
    ]);
  });

  it("stops at an empty page, whatever the total says", async () => {
    const fetch = github({
      page: (page) =>
        json({
          total_count: 5,
          repositories: page === 1 ? [repository(1)] : [],
        }),
    });

    await expect(adapter.findRepositories()).resolves.toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("signs in as the App, then uses the token of the installation", async () => {
    vi.useFakeTimers({ now: new Date("2026-02-03T04:05:06.000Z") });
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetch = github();

    await adapter.findRepositories();

    const headers = fetch.mock.calls.map(
      ([, init]) => init.headers as Record<string, string>,
    );
    for (const sent of headers) {
      expect(sent).toMatchObject({
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "atalaya",
      });
    }
    const jwt = headers[0]!["authorization"]!.replace("Bearer ", "");
    const { payload } = await jwtVerify(jwt, publicKey, {
      algorithms: ["RS256"],
    });
    const now = Date.now() / 1000;
    expect(payload).toEqual({ iss: "123", iat: now - 60, exp: now + 540 });
    expect(headers[1]!["authorization"]).toBe(`Bearer ${jwt}`);
    expect(headers[2]!["authorization"]).toBe(`Bearer ${TOKEN}`);
    expect(timeout.mock.calls).toEqual([[5000], [5000], [5000]]);
    vi.useRealTimers();
  });

  it.each([
    ["the App has no installation", { installations: () => json([]) }],
    [
      "the installation is suspended",
      {
        installations: () =>
          json([{ id: 7, suspended_at: "2026-01-01T00:00:00Z" }]),
      },
    ],
    ["GitHub rejected the credentials", { installations: () => json({}, 401) }],
    ["GitHub rejected the credentials", { page: () => json({}, 401) }],
  ] as [string, IAnswers][])(
    "says that the App is not connected because %s, with no secret",
    async (reason, answers) => {
      const fetch = github(answers);

      const error = await failure();

      expect(error).toBeInstanceOf(GithubAppNotConnectedException);
      // The logs only write a cause that is an error.
      expect(error.cause).toEqual(new Error(reason));
      const said = inspect(error, { depth: 10 });
      for (const [, init] of fetch.mock.calls) {
        const sent = (init.headers as Record<string, string>)["authorization"]!;
        expect(said).not.toContain(sent.replace("Bearer ", ""));
      }
    },
  );

  it.each([
    ["a 500", { installations: () => json({}, 500) }],
    ["a 403", { token: () => json({}, 403) }],
    ["a body that is not JSON", { token: () => json(`${TOKEN} oops`, 201) }],
    ["another shape", { page: () => json({ repositories: [] }) }],
    [
      "a token that no header can carry",
      { token: () => json({ token: `${TOKEN}\n${TOKEN}` }, 201) },
    ],
  ] as [string, IAnswers][])(
    "says that GitHub is not available after %s, with no secret",
    async (_, answers) => {
      const fetch = github(answers);

      const error = await failure();

      expect(error).toBeInstanceOf(GithubUnavailableException);
      expect(error.cause).toBeDefined();
      const said = inspect(error, { depth: 10 });
      expect(said).not.toContain("ghs_");
      for (const [, init] of fetch.mock.calls) {
        const sent = (init.headers as Record<string, string>)["authorization"]!;
        expect(said).not.toContain(sent.replace("Bearer ", ""));
      }
      expect(said).not.toContain("PRIVATE KEY");
    },
  );

  it.each([
    new DOMException("The operation timed out", "TimeoutError"),
    new TypeError("fetch failed"),
  ])("says that GitHub is not available after $name", async (cause) => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(cause));

    const error = await failure();

    expect(error).toBeInstanceOf(GithubUnavailableException);
    expect(error.cause).toBe(cause);
  });
});
