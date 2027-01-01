import { hkdfSync } from "node:crypto";
import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { Inject, Injectable } from "@nestjs/common";
import { jwtVerify, SignJWT } from "jose";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";

/** The access tokens (JWT) that the api gives to the owner, and only it reads. */
@Injectable()
export class AccessTokens {
  // Every replica gets the same one, with no variable of its own to set.
  private readonly signingSecret: Uint8Array;

  constructor(@Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig) {
    this.signingSecret = new Uint8Array(
      hkdfSync("sha256", config.clientSecret, "", "atalaya access token", 32),
    );
  }

  /** Short, because signing out does not end it. */
  sign(): Promise<string> {
    return new SignJWT()
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(this.config.ownerId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(this.signingSecret);
  }

  /** The user of the token, who is always the owner. */
  async verify(token: string): Promise<string> {
    try {
      await jwtVerify(token, this.signingSecret, {
        algorithms: ["HS256"],
        subject: this.config.ownerId,
        requiredClaims: ["exp"],
      });
    } catch (cause) {
      throw new UnauthenticatedException({ cause });
    }
    return this.config.ownerId;
  }
}
