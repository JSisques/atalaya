import { createHash, randomBytes } from "node:crypto";
import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubSignInRequiredException } from "./github-sign-in-required.exception";
import { ProviderUnavailableException } from "./provider-unavailable.exception";
import type { ISignInTransaction } from "./sign-in-transaction";

// Who signs in waits for it.
const TIMEOUT = 5_000;

// GitHub answers 200 also to a code that it rejects.
const exchangeSchema = z.union([
  z.object({
    // Only what a header can carry: else the error of `fetch` would say it.
    access_token: z.string().regex(/^[\x21-\x7e]+$/),
    // Both are missing when the App has expiration of user tokens off.
    refresh_token: z.string().min(1).optional(),
    expires_in: z.int().positive().optional(),
  }),
  z.object({ error: z.string() }),
]);

const userSchema = z.object({ id: z.int().positive() });

export interface IGithubUserToken {
  accessToken: string;
  refreshToken: string | null;
  /** Seconds. */
  expiresIn: number | null;
}

/** Asks GitHub who the user is, as the GitHub App. */
@Injectable()
export class GithubSignIn {
  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly auth: IAuthConfig,
    @Inject(GITHUB_CONFIG_TOKEN) private readonly github: IGithubConfig,
  ) {}

  /** Where to send the user, and what to check when they come back. */
  start(): { url: string; transaction: ISignInTransaction } {
    const transaction = {
      state: randomBytes(32).toString("base64url"),
      verifier: randomBytes(32).toString("base64url"),
    };
    const url = new URL(`${this.github.url}/login/oauth/authorize`);
    url.search = new URLSearchParams({
      client_id: this.auth.clientId,
      redirect_uri: this.auth.redirectUri,
      state: transaction.state,
      code_challenge: createHash("sha256")
        .update(transaction.verifier)
        .digest("base64url"),
      code_challenge_method: "S256",
      // Else a browser that is in another account could never change it.
      prompt: "select_account",
    }).toString();
    return { url: url.href, transaction };
  }

  /**
   * The id of the account that signed in, and its token, which only the one of
   * the owner may keep.
   */
  async identify(
    code: string,
    { verifier }: ISignInTransaction,
  ): Promise<{ userId: string; token: IGithubUserToken }> {
    const answer = await this.token({
      code,
      redirect_uri: this.auth.redirectUri,
      code_verifier: verifier,
    });
    if ("error" in answer) {
      const cause = new Error(`GitHub refused the code: ${answer.error}`);
      // Any other, such as a wrong client secret, says nothing about the user.
      if (answer.error === "bad_verification_code") {
        throw new UnauthenticatedException({ cause });
      }
      throw new ProviderUnavailableException(cause);
    }
    const token = toUserToken(answer);
    const { id } = await this.request(
      `${this.github.apiUrl}/user`,
      {
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${token.accessToken}`,
          "x-github-api-version": "2022-11-28",
        },
      },
      userSchema,
    );
    return { userId: String(id), token };
  }

  /** New tokens for a refresh token, which then no longer works. */
  async refresh(refreshToken: string): Promise<IGithubUserToken> {
    const answer = await this.token({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    if ("error" in answer) {
      const cause = new Error(`GitHub refused the refresh: ${answer.error}`);
      if (answer.error === "bad_refresh_token") {
        throw new GithubSignInRequiredException(cause);
      }
      throw new ProviderUnavailableException(cause);
    }
    return toUserToken(answer);
  }

  private token(grant: Record<string, string>) {
    return this.request(
      `${this.github.url}/login/oauth/access_token`,
      {
        method: "POST",
        headers: { accept: "application/json" },
        body: new URLSearchParams({
          client_id: this.auth.clientId,
          client_secret: this.auth.clientSecret,
          ...grant,
        }),
      },
      exchangeSchema,
    );
  }

  private async request<T>(
    url: string,
    init: { method?: string; headers: object; body?: URLSearchParams },
    schema: z.ZodType<T>,
  ): Promise<T> {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { ...init.headers, "user-agent": "atalaya" },
        signal: AbortSignal.timeout(TIMEOUT),
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(`GitHub answered ${response.status} to ${url}`);
      }
      return schema.parse(parse(text));
    } catch (error) {
      throw new ProviderUnavailableException(error);
    }
  }
}

function toUserToken(answer: {
  access_token: string;
  refresh_token?: string | undefined;
  expires_in?: number | undefined;
}): IGithubUserToken {
  return {
    accessToken: answer.access_token,
    refreshToken: answer.refresh_token ?? null,
    expiresIn: answer.expires_in ?? null,
  };
}

/** Without the error of the parser, which quotes the body. */
function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("GitHub answered with a body that is not JSON");
  }
}
