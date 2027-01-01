import { AccessTokens } from "../src/core/auth/access-tokens";
import { loadAuthConfig } from "../src/core/config/auth-config";

/** An access token of the owner, as a sign in gives. */
export const accessToken = () =>
  new AccessTokens(loadAuthConfig(process.env)).sign();
