import { createHash, timingSafeEqual } from "node:crypto";
import {
  type IAuthenticator,
  UnauthenticatedException,
} from "@jsisques/ddd-kit/transport";
import { Inject, Injectable } from "@nestjs/common";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";

/** Lets in an AI of the owner, with the token of the MCP and no other. */
@Injectable()
export class McpAuthenticator implements IAuthenticator {
  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
  ) {}

  async authenticate(token: string) {
    const { mcpToken, ownerId } = this.config;
    if (!mcpToken || !isSame(token, mcpToken)) {
      throw new UnauthenticatedException();
    }
    return { userId: ownerId, tenantId: null };
  }
}

/** Takes the same time wherever they differ. The hashes have the same length. */
function isSame(given: string, expected: string): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(given), hash(expected));
}
