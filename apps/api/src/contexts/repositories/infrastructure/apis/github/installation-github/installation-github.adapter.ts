import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { GithubApp } from "@/core/github/github-app";
import type {
  IGithubInstallationPort,
  IGithubInstallationPortResult,
} from "@/contexts/repositories/application/ports/github-installation/github-installation.port";

const PAGE_SIZE = 100;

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
  constructor(private readonly app: GithubApp) {}

  async findRepositories(): Promise<IGithubInstallationPortResult[]> {
    const token = await this.app.installationToken();
    const found: IGithubInstallationPortResult[] = [];
    for (let page = 1; ; page++) {
      const { total_count, repositories } = await this.app.request(
        "GET",
        `/installation/repositories?per_page=${PAGE_SIZE}&page=${page}`,
        token,
        pageSchema,
      );
      found.push(
        ...repositories.map((repository) => ({
          id: String(repository.id),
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
}
