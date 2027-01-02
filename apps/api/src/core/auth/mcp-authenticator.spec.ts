import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it } from "vitest";
import type { IAuthConfig } from "@/core/config/auth-config";
import { McpAuthenticator } from "./mcp-authenticator";

const authenticator = (mcpToken?: string) =>
  new McpAuthenticator({ ownerId: "42", mcpToken } as IAuthConfig);

describe("McpAuthenticator", () => {
  it("lets in the owner with the token of the MCP", async () => {
    await expect(
      authenticator("s3cret").authenticate("s3cret"),
    ).resolves.toEqual({ userId: "42", tenantId: null });
  });

  it.each([
    ["another token", "s3cret", "s3creT"],
    ["a part of the token", "s3cret", "s3cre"],
    ["an empty token", "s3cret", ""],
    ["any token when it has none", undefined, "undefined"],
    ["an empty token when it has none", undefined, ""],
  ])("rejects %s", async (_name, expected, given) => {
    await expect(authenticator(expected).authenticate(given)).rejects.toThrow(
      UnauthenticatedException,
    );
  });
});
