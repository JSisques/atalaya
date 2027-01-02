import { resolveBearerToken } from "./bearer-token";

export interface IAuthConfig {
  /** The id of the only GitHub account that can enter. */
  ownerId: string;
  /** Of the GitHub App. */
  clientId: string;
  clientSecret: string;
  /** The `/auth/callback` of the web app, whose origin is the one allowed. */
  redirectUri: string;
  /** The only token that the MCP takes. Without it, the MCP rejects everyone. */
  mcpToken: string | undefined;
}

// The code and the state are added to it, so it has no query of its own.
function isRedirectUri(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, username, password } = new URL(value);
  return (
    (protocol === "https:" || protocol === "http:") &&
    !username &&
    !password &&
    !/[?#]/.test(value)
  );
}

/**
 * Validates who can sign in and how, so it fails at startup. Apart from
 * `loadConfig`: the migrations need none of it. The errors never have
 * the secrets.
 */
export function loadAuthConfig(
  env: Record<string, string | undefined>,
): IAuthConfig {
  const ownerId = env["AUTH_OWNER_ID"]?.trim();
  if (!ownerId) {
    throw new Error(
      "Missing AUTH_OWNER_ID: set it to the id of the GitHub account of the owner",
    );
  }
  // A name can change hands; the id cannot.
  if (!/^[1-9]\d*$/.test(ownerId)) {
    throw new Error(
      "Invalid AUTH_OWNER_ID: expected the number of the account, not its name",
    );
  }
  const clientId = env["AUTH_CLIENT_ID"]?.trim();
  if (!clientId) {
    throw new Error(
      "Missing AUTH_CLIENT_ID: set it to the client id of the GitHub App",
    );
  }
  const clientSecret = env["AUTH_CLIENT_SECRET"]?.trim();
  if (!clientSecret) {
    throw new Error(
      "Missing AUTH_CLIENT_SECRET: set it to a client secret of the GitHub App",
    );
  }
  const redirectUri = env["AUTH_REDIRECT_URI"]?.trim();
  if (!redirectUri) {
    throw new Error(
      "Missing AUTH_REDIRECT_URI: set it to the /auth/callback of the web app",
    );
  }
  if (!isRedirectUri(redirectUri)) {
    throw new Error(
      "Invalid AUTH_REDIRECT_URI: expected an http:// or https:// URL, " +
        "with no user, query or fragment",
    );
  }
  return {
    ownerId,
    clientId,
    clientSecret,
    redirectUri: new URL(redirectUri).href,
    mcpToken: resolveBearerToken("MCP_TOKEN", env["MCP_TOKEN"]),
  };
}
