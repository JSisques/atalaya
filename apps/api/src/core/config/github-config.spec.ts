import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { loadGithubConfig } from "./github-config";

const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const pem = (type: "pkcs1" | "pkcs8") =>
  rsa.export({ type, format: "pem" }).toString();
const base64 = (value: string) => Buffer.from(value).toString("base64");
const env = {
  GITHUB_APP_ID: "123",
  GITHUB_APP_PRIVATE_KEY: base64(pem("pkcs1")),
};

describe("loadGithubConfig", () => {
  it.each(["pkcs1", "pkcs8"] as const)("reads a %s key", (type) => {
    const config = loadGithubConfig({
      ...env,
      GITHUB_APP_PRIVATE_KEY: base64(pem(type)),
    });

    expect(config).toMatchObject({
      appId: "123",
      apiUrl: "https://api.github.com",
      url: "https://github.com",
    });
    expect(config.privateKey.equals(rsa)).toBe(true);
  });

  it.each(["GITHUB_APP_ID", "GITHUB_APP_PRIVATE_KEY"])("needs %s", (name) => {
    expect(() => loadGithubConfig({ ...env, [name]: " " })).toThrow(
      `Missing ${name}`,
    );
  });

  const ec = generateKeyPairSync("ec", { namedCurve: "P-256" })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();

  it.each([
    ["not a key", base64("s3cret-value")],
    ["a PEM not in base64", pem("pkcs1")],
    ["a key of another type", base64(ec)],
    ["a truncated key", base64(pem("pkcs1").slice(0, 200))],
  ])("rejects %s, without saying it", (_, value) => {
    let error: Error | undefined;
    try {
      loadGithubConfig({ ...env, GITHUB_APP_PRIVATE_KEY: value });
    } catch (thrown) {
      error = thrown as Error;
    }

    expect(error?.message).toMatch("Invalid GITHUB_APP_PRIVATE_KEY");
    expect(error?.message).not.toContain(value.slice(0, 20));
    expect(error?.cause).toBeUndefined();
  });

  it.each([
    ["http://127.0.0.1:1234", "http://127.0.0.1:1234"],
    ["https://github.example/api/v3/", "https://github.example/api/v3"],
  ])("reads the API URL %s", (GITHUB_API_URL, apiUrl) => {
    expect(loadGithubConfig({ ...env, GITHUB_API_URL }).apiUrl).toBe(apiUrl);
  });

  it.each(["github.example", "http://github.example"])(
    "rejects the API URL %s",
    (GITHUB_API_URL) => {
      expect(() => loadGithubConfig({ ...env, GITHUB_API_URL })).toThrow(
        "Invalid GITHUB_API_URL",
      );
    },
  );

  it.each([
    ["http://127.0.0.1:1234", "http://127.0.0.1:1234"],
    ["https://github.example//", "https://github.example"],
  ])("reads the URL %s", (GITHUB_URL, url) => {
    expect(loadGithubConfig({ ...env, GITHUB_URL }).url).toBe(url);
  });

  it.each(["github.example", "http://github.example"])(
    "rejects the URL %s",
    (GITHUB_URL) => {
      expect(() => loadGithubConfig({ ...env, GITHUB_URL })).toThrow(
        "Invalid GITHUB_URL",
      );
    },
  );
});
