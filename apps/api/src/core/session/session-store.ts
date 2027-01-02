import { createHash, randomBytes } from "node:crypto";
import type { IClock } from "@jsisques/ddd-kit/application";
import { EntityManager } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { GithubTokenStore } from "./github-token-store";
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
    private readonly githubTokens: GithubTokenStore,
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

  /** With no session left, the token of GitHub is forgotten too. */
  async close(token: string): Promise<void> {
    const closed = await this.em.nativeDelete(SessionEntity, {
      tokenHash: hash(token),
    });
    if (!closed) return;
    const open = await this.em.count(SessionEntity, {
      userId: this.config.ownerId,
      expiresAt: { $gt: this.clock.now() },
    });
    if (!open) await this.githubTokens.forget();
  }

  private endFrom(now: Date): Date {
    return new Date(now.getTime() + SESSION_LIFETIME);
  }
}
