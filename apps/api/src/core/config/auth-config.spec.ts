import { describe, expect, it } from "vitest";
import { loadAuthConfig } from "./auth-config";

const env = {
  AUTH_OWNER_ID: " 42 ",
  AUTH_CLIENT_ID: "web",
  AUTH_CLIENT_SECRET: "hunter2",
  AUTH_REDIRECT_URI: "https://app.example/auth/callback",
};

describe("loadAuthConfig", () => {
  it("reads the owner and the client", () => {
    expect(loadAuthConfig(env)).toEqual({
      ownerId: "42",
      clientId: "web",
      clientSecret: "hunter2",
      redirectUri: "https://app.example/auth/callback",
    });
  });

  // The cookies and GitHub read it as text.
  it("writes the redirect URI in its normal form", () => {
    expect(
      loadAuthConfig({
        ...env,
        AUTH_REDIRECT_URI: "HTTPS://App.example:443/auth/callback",
      }).redirectUri,
    ).toBe("https://app.example/auth/callback");
  });

  it.each([
    "AUTH_OWNER_ID",
    "AUTH_CLIENT_ID",
    "AUTH_CLIENT_SECRET",
    "AUTH_REDIRECT_URI",
  ])("needs %s", (name) => {
    expect(() => loadAuthConfig({ ...env, [name]: " " })).toThrow(
      `Missing ${name}`,
    );
  });

  it("reads the token of the MCP, which can be missing", () => {
    expect(loadAuthConfig(env).mcpToken).toBeUndefined();
    expect(loadAuthConfig({ ...env, MCP_TOKEN: " s3cret\n" }).mcpToken).toBe(
      "s3cret",
    );
    expect(() => loadAuthConfig({ ...env, MCP_TOKEN: "two words" })).toThrow(
      /^Invalid MCP_TOKEN: expected only letters, digits and -._~\+\/=$/,
    );
  });

  it.each(["octocat", "0", "-1", "1.5", "042"])(
    "rejects the owner %s, which is not an id",
    (id) => {
      expect(() => loadAuthConfig({ ...env, AUTH_OWNER_ID: id })).toThrow(
        "Invalid AUTH_OWNER_ID",
      );
    },
  );

  it.each([
    "/auth/callback",
    "ftp://app.example/auth/callback",
    "https://app.example/auth/callback?a=1",
    "https://app.example/auth/callback#a",
  ])("rejects the redirect URI %s", (uri) => {
    expect(() => loadAuthConfig({ ...env, AUTH_REDIRECT_URI: uri })).toThrow(
      "Invalid AUTH_REDIRECT_URI: expected an http:// or https:// URL",
    );
  });
});
