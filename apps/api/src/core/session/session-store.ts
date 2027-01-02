import { createHash, randomBytes } from "node:crypto";
import type { IClock } from "@jsisques/ddd-kit/application";
import { EntityManager } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { SESSION_LIFETIME } from "./session-lifetime.constants";
import { SessionEntity } from "./session.entity";

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** The sessions of the owner, by the refresh token of each one. */
@Injectable()
export class SessionStore {
  constructor(
    private readonly em: EntityManager,
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  /** Opens a session and gives its refresh token. */
  async open(): Promise<string> {
    const now = this.clock.now();
    await this.em.nativeDelete(SessionEntity, { expiresAt: { $lte: now } });
    const token = randomBytes(32).toString("base64url");
    await this.em.insert(SessionEntity, {
      tokenHash: hash(token),
      userId: this.config.ownerId,
      expiresAt: this.endFrom(now),
    });
    return token;
  }

  /** Whether the session is open, which also makes it last longer. */
  async renew(token: string): Promise<boolean> {
    const now = this.clock.now();
    const renewed = await this.em.nativeUpdate(
      SessionEntity,
      {
        tokenHash: hash(token),
        userId: this.config.ownerId,
        expiresAt: { $gt: now },
      },
      { expiresAt: this.endFrom(now) },
    );
    return renewed > 0;
  }

  async close(token: string): Promise<void> {
    await this.em.nativeDelete(SessionEntity, { tokenHash: hash(token) });
  }

  private endFrom(now: Date): Date {
    return new Date(now.getTime() + SESSION_LIFETIME);
  }
}
