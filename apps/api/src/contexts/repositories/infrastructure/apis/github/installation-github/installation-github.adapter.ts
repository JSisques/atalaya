import { Inject, Injectable } from "@nestjs/common";
import { SignJWT } from "jose";
import { z } from "zod";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubAppNotConnectedException } from "@/contexts/repositories/domain/exceptions/github-app-not-connected/github-app-not-connected.exception";
import { GithubUnavailableException } from "@/contexts/repositories/domain/exceptions/github-unavailable/github-unavailable.exception";
import type { IRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/repository/repository.primitives";
import type { IGithubInstallationPort } from "@/contexts/repositories/application/ports/github-installation/github-installation.port";

const TIMEOUT = 5_000;
const PAGE_SIZE = 100;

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

const pageSchema = z.object({
  total_count: z.int().nonnegative(),
  repositories: z.array(
    z.object({
      id: z.int().positive(),
      name: z.string(),
      html_url: z.url(),
      private: z.boolean(),
      fork: z.boolean(),
      pushed_at: z.iso.datetime({ offset: true }).nullable(),
    }),
  ),
});

/** Reads GitHub at the moment, as the installation of the App. */
@Injectable()
export class InstallationGithubAdapter implements IGithubInstallationPort {
  constructor(
    @Inject(GITHUB_CONFIG_TOKEN) private readonly config: IGithubConfig,
  ) {}

  async findRepositories(): Promise<IRepositoryPrimitives[]> {
    const token = await this.installationToken();
    const found: IRepositoryPrimitives[] = [];
    for (let page = 1; ; page++) {
      const { total_count, repositories } = await this.request(
        "GET",
        `/installation/repositories?per_page=${PAGE_SIZE}&page=${page}`,
        token,
        pageSchema,
      );
      found.push(
        ...repositories.map((repository) => ({
          id: repository.id,
          name: repository.name,
          url: repository.html_url,
          private: repository.private,
          fork: repository.fork,
          pushedAt: repository.pushed_at,
        })),
      );
      if (found.length >= total_count || repositories.length === 0) {
        return found;
      }
    }
  }

  private async installationToken(): Promise<string> {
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

  private async request<T>(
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
