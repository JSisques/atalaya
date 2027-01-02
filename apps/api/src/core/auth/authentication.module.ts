import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { AUTHENTICATOR } from "@jsisques/nestjs-kit/mcp";
import { Module } from "@nestjs/common";
import { loadAuthConfig } from "@/core/config/auth-config";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import { AccessTokens } from "./access-tokens";
import { McpAuthenticator } from "./mcp-authenticator";
import { OwnerAuthenticator } from "./owner-authenticator";
import { OwnerAuthorizer } from "./owner-authorizer";

const CORE_PROVIDERS = [
  {
    provide: AUTH_CONFIG_TOKEN,
    useFactory: () => loadAuthConfig(process.env),
  },
  AccessTokens,
  OwnerAuthenticator,
  { provide: AUTHORIZER, useClass: OwnerAuthorizer },
];

const MCP_PROVIDERS = [{ provide: AUTHENTICATOR, useClass: McpAuthenticator }];

const EXPORTS = [AUTH_CONFIG_TOKEN, AccessTokens];

/** Who calls: the owner, one of his AIs, or nobody. */
@Module({
  providers: [...CORE_PROVIDERS, ...MCP_PROVIDERS],
  exports: [...EXPORTS],
})
export class AuthenticationModule {}
