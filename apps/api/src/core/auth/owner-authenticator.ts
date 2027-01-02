import type { IAuthenticator } from "@jsisques/ddd-kit/transport";
import { Injectable } from "@nestjs/common";
import { AccessTokens } from "./access-tokens";

/** Lets in the owner, with an access token of a session. */
@Injectable()
export class OwnerAuthenticator implements IAuthenticator {
  constructor(private readonly tokens: AccessTokens) {}

  async authenticate(token: string) {
    return { userId: await this.tokens.verify(token), tenantId: null };
  }
}
