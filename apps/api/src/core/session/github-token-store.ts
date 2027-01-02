import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { IClock } from "@jsisques/ddd-kit/application";
import { EntityManager, LockMode } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { GithubSignIn, type IGithubUserToken } from "./github-sign-in";
import { GithubSignInRequiredException } from "./github-sign-in-required.exception";
import { GithubTokenEntity } from "./github-token.entity";

// A token that ends sooner could end on the way.
const MARGIN = 60_000;
const CIPHER = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/** The user token of the owner, which only leaves it to call GitHub. */
@Injectable()
export class GithubTokenStore {
  private readonly key: Uint8Array;

  constructor(
    private readonly em: EntityManager,
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
    private readonly github: GithubSignIn,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {
    this.key = new Uint8Array(
      hkdfSync("sha256", config.clientSecret, "", "atalaya github token", 32),
    );
  }

  /** Replaces what it had. */
  async keep(token: IGithubUserToken): Promise<void> {
    await this.em.upsert(GithubTokenEntity, {
      userId: this.config.ownerId,
      ...this.toRow(token),
    });
  }

  async forget(): Promise<void> {
    await this.em.nativeDelete(GithubTokenEntity, {
      userId: this.config.ownerId,
    });
  }

  /**
   * A token that GitHub takes, refreshed if needed. In a transaction of its own:
   * a refresh token works only once, so the new one has to stay stored when the
   * command that asked for it fails. The lock makes a second call wait for it.
   */
  accessToken(): Promise<string> {
    const userId = this.config.ownerId;
    return this.em.fork().transactional(async (em) => {
      const row = await em.findOne(
        GithubTokenEntity,
        { userId },
        { lockMode: LockMode.PESSIMISTIC_WRITE },
      );
      if (!row) throw new GithubSignInRequiredException();
      const accessToken = this.decrypt(row.accessToken);
      const left = row.expiresAt
        ? row.expiresAt.getTime() - this.clock.now().getTime()
        : Infinity;
      if (left >= MARGIN) return accessToken;
      if (!row.refreshToken) {
        if (left > 0) return accessToken;
        throw new GithubSignInRequiredException();
      }
      const next = await this.github.refresh(this.decrypt(row.refreshToken));
      await em.nativeUpdate(GithubTokenEntity, { userId }, this.toRow(next));
      return next.accessToken;
    });
  }

  private toRow({ accessToken, refreshToken, expiresIn }: IGithubUserToken) {
    return {
      accessToken: this.encrypt(accessToken),
      refreshToken: refreshToken ? this.encrypt(refreshToken) : null,
      expiresAt: expiresIn
        ? new Date(this.clock.now().getTime() + expiresIn * 1000)
        : null,
    };
  }

  /** The IV, the tag and the encrypted text, in base64. */
  private encrypt(value: string): string {
    const iv = randomBytes(IV_LENGTH);
    const cipher = createCipheriv(CIPHER, this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, "utf8"),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
      "base64",
    );
  }

  private decrypt(stored: string): string {
    const bytes = Buffer.from(stored, "base64");
    try {
      const decipher = createDecipheriv(
        CIPHER,
        this.key,
        bytes.subarray(0, IV_LENGTH),
        { authTagLength: TAG_LENGTH },
      );
      decipher.setAuthTag(bytes.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH));
      return Buffer.concat([
        decipher.update(bytes.subarray(IV_LENGTH + TAG_LENGTH)),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      // It was encrypted with another client secret, or it is not one.
      throw new GithubSignInRequiredException(
        new Error("The stored token cannot be decrypted"),
      );
    }
  }
}
