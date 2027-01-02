import { Inject, Injectable } from "@nestjs/common";
import { SignJWT } from "jose";
import { z } from "zod";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubAppNotConnectedException } from "./github-app-not-connected.exception";
import { GithubUnavailableException } from "./github-unavailable.exception";

const TIMEOUT = 5_000;

// The App is private, so it has one installation at most.
const installationsSchema = z.array(
  z.object({
    id: z.int().positive(),
    suspended_at: z.string().nullable(),
  }),
);

const tokenSchema = z.object({
  // Only what a header can carry: else the error of `fetch` would say it.
  token: z.string().regex(/^[\x21-\x7e]+$/),
});

/** Asks GitHub as the App, and not as the owner. */
@Injectable()
export class GithubApp {
  constructor(
    @Inject(GITHUB_CONFIG_TOKEN) private readonly config: IGithubConfig,
  ) {}

  /** A token of the only installation, new at each call. */
  async installationToken(): Promise<string> {
    const jwt = await this.appJwt();
    const [installation] = await this.request(
      "GET",
      "/app/installations",
      jwt,
      installationsSchema,
    );
    if (!installation) {
      throw new GithubAppNotConnectedException({
        reason: "the App has no installation",
      });
    }
    if (installation.suspended_at) {
      throw new GithubAppNotConnectedException({
        reason: "the installation is suspended",
      });
    }
    const { token } = await this.request(
      "POST",
      `/app/installations/${installation.id}/access_tokens`,
      jwt,
      tokenSchema,
    );
    return token;
  }

  private async appJwt(): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    try {
      return await new SignJWT()
        .setProtectedHeader({ alg: "RS256" })
        .setIssuer(this.config.appId)
        .setIssuedAt(now - 60)
        .setExpirationTime(now + 9 * 60)
        .sign(this.config.privateKey);
    } catch (cause) {
      throw new GithubUnavailableException({ cause });
    }
  }

  async request<T>(
    method: "GET" | "POST",
    path: string,
    credential: string,
    schema: z.ZodType<T>,
  ): Promise<T> {
    let status: number;
    let text: string;
    try {
      const response = await fetch(`${this.config.apiUrl}${path}`, {
        method,
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${credential}`,
          "x-github-api-version": "2022-11-28",
          "user-agent": "atalaya",
        },
        signal: AbortSignal.timeout(TIMEOUT),
      });
      status = response.status;
      text = await response.text();
    } catch (cause) {
      throw new GithubUnavailableException({ cause });
    }
    if (status === 401) {
      throw new GithubAppNotConnectedException({
        reason: "GitHub rejected the credentials",
      });
    }
    const answered = `GitHub answered ${status} to ${method} ${path}`;
    if (status < 200 || status > 299) {
      throw new GithubUnavailableException({ cause: new Error(answered) });
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      // Not the error of the parser, which quotes the body.
      throw new GithubUnavailableException({
        cause: new Error(`${answered} with a body that is not JSON`),
      });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new GithubUnavailableException({ cause: parsed.error });
    }
    return parsed.data;
  }
}
