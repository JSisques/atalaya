import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubSignInRequiredException } from "@/core/session/github-sign-in-required.exception";
import { GithubTokenStore } from "@/core/session/github-token-store";
import { ProviderUnavailableException } from "@/core/session/provider-unavailable.exception";
import type {
  IGithubIssuePort,
  IGithubIssuePortResult,
} from "@/contexts/board/application/ports/github-issue/github-issue.port";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { GithubMoveFailedException } from "@/contexts/board/domain/exceptions/github-move-failed/github-move-failed.exception";
import { GithubMoveRejectedException } from "@/contexts/board/domain/exceptions/github-move-rejected/github-move-rejected.exception";

const TIMEOUT = 5_000;

// GitHub writes a status by its name, which can change, and reads it by its id.
const STATUSES: Record<BoardColumnEnum, { id: number; name: string }> = {
  [BoardColumnEnum.BACKLOG]: { id: 2, name: "Backlog" },
  [BoardColumnEnum.IN_PROGRESS]: { id: 4, name: "In progress" },
  [BoardColumnEnum.IN_REVIEW]: { id: 8, name: "In review" },
  [BoardColumnEnum.DONE]: { id: 5, name: "Done" },
};

const CLOSE_REASONS = new Map([
  ["completed", BoardCloseReasonEnum.COMPLETED],
  ["not_planned", BoardCloseReasonEnum.NOT_PLANNED],
  ["duplicate", BoardCloseReasonEnum.DUPLICATE],
]);

const issueSchema = z.object({
  // Missing in a repository with no statuses, where GitHub ignores the write.
  status: z.object({ id: z.int(), name: z.string() }).nullish(),
  closed_at: z.iso.datetime({ offset: true }).nullish(),
  state_reason: z.string().nullish(),
});

/** Writes the status of an issue, which also closes or reopens it. */
@Injectable()
export class IssueGithubAdapter implements IGithubIssuePort {
  constructor(
    private readonly tokens: GithubTokenStore,
    @Inject(GITHUB_CONFIG_TOKEN) private readonly config: IGithubConfig,
  ) {}

  async move(
    { repositoryUrl, number }: Parameters<IGithubIssuePort["move"]>[0],
    column: BoardColumnEnum,
  ): Promise<IGithubIssuePortResult> {
    // The url of any issue or pull request is `/{owner}/{repo}/...`.
    const [, owner, repo] = new URL(repositoryUrl).pathname.split("/");
    const path = `/repos/${owner}/${repo}/issues/${number}`;
    const asked = STATUSES[column];
    const { status, closed_at, state_reason } = await this.patch(path, {
      status: asked.name,
    });
    if (status?.id !== asked.id) {
      throw new GithubMoveRejectedException({
        reason: `GitHub did not set the status of ${path}`,
      });
    }
    return {
      statusId: String(status.id),
      statusName: status.name,
      closedAt: closed_at ? new Date(closed_at) : null,
      closeReason: closed_at
        ? (CLOSE_REASONS.get(state_reason ?? "") ?? null)
        : null,
    };
  }

  private async patch(
    path: string,
    body: object,
  ): Promise<z.infer<typeof issueSchema>> {
    const token = await this.accessToken();
    let status: number;
    let text: string;
    try {
      const response = await fetch(`${this.config.apiUrl}${path}`, {
        method: "PATCH",
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "x-github-api-version": "2022-11-28",
          "user-agent": "atalaya",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      status = response.status;
      text = await response.text();
    } catch (cause) {
      throw new GithubMoveFailedException({ cause });
    }
    const answered = `GitHub answered ${status} to PATCH ${path}`;
    if (status === 401) {
      throw new GithubSignInRequiredException(new Error(answered));
    }
    if (status >= 400 && status < 500 && status !== 429) {
      throw new GithubMoveRejectedException({ reason: answered });
    }
    if (status < 200 || status > 299) {
      throw new GithubMoveFailedException({ cause: new Error(answered) });
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      // Not the error of the parser, which quotes the body.
      throw new GithubMoveFailedException({
        cause: new Error(`${answered} with a body that is not JSON`),
      });
    }
    const parsed = issueSchema.safeParse(json);
    if (!parsed.success)
      throw new GithubMoveFailedException({ cause: parsed.error });
    return parsed.data;
  }

  private async accessToken(): Promise<string> {
    try {
      return await this.tokens.accessToken();
    } catch (error) {
      // A refresh that got no answer is a move that did not get one.
      if (error instanceof ProviderUnavailableException) {
        throw new GithubMoveFailedException({ cause: error });
      }
      throw error;
    }
  }
}
