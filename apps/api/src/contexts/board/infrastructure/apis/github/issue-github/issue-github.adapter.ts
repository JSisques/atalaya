import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import type { IGithubConfig } from "@/core/config/github-config";
import { GithubApp } from "@/core/github/github-app";
import { GithubSignInRequiredException } from "@/core/session/github-sign-in-required.exception";
import { GithubTokenStore } from "@/core/session/github-token-store";
import { ProviderUnavailableException } from "@/core/session/provider-unavailable.exception";
import type {
  IGithubIssuePort,
  IGithubIssuePortCreated,
  IGithubIssuePortResult,
  IGithubIssuePortTarget,
} from "@/contexts/board/application/ports/github-issue/github-issue.port";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import { GithubIssueRejectedException } from "@/contexts/board/domain/exceptions/github-issue-rejected/github-issue-rejected.exception";
import { GithubIssueUnconfirmedException } from "@/contexts/board/domain/exceptions/github-issue-unconfirmed/github-issue-unconfirmed.exception";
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

// The labels of the templates of the owner.
const LABELS: Record<BoardIssueTypeEnum, string> = {
  [BoardIssueTypeEnum.FEATURE]: "enhancement",
  [BoardIssueTypeEnum.BUG]: "bug",
};

const DETAIL_QUERY = `query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $number) {
      title
      body
      author { login }
      comments(last: 100) {
        totalCount
        nodes { id body createdAt author { login } }
      }
    }
  }
}`;

const actorSchema = z.object({ login: z.string() }).nullable();

const createdSchema = z.object({
  number: z.int(),
  title: z.string(),
  html_url: z.url(),
  created_at: z.iso.datetime({ offset: true }),
  status: z.object({ id: z.int(), name: z.string() }).nullish(),
});

// GitHub answers 200 also with errors, maybe with a part of the data.
const graphqlSchema = z.union([
  z.object({ errors: z.array(z.unknown()).min(1) }),
  z.object({
    data: z.object({
      repository: z
        .object({
          issue: z
            .object({
              title: z.string(),
              body: z.string().nullable(),
              author: actorSchema,
              comments: z.object({
                totalCount: z.int(),
                nodes: z.array(
                  z.object({
                    id: z.string(),
                    body: z.string(),
                    createdAt: z.iso.datetime({ offset: true }),
                    author: actorSchema,
                  }),
                ),
              }),
            })
            .nullable(),
        })
        .nullable(),
    }),
  }),
]);

/** What to throw for each way a request can end. */
interface IErrors {
  rejected(reason: string): Error;
  /** Nothing was done. */
  failed(cause: unknown): Error;
  /** The request was sent and got no valid answer. */
  unanswered(cause: unknown): Error;
}

const moveFailed = (cause: unknown) => new GithubMoveFailedException({ cause });
const MOVE_ERRORS: IErrors = {
  rejected: (reason) => new GithubMoveRejectedException({ reason }),
  failed: moveFailed,
  unanswered: moveFailed,
};

const issueFailed = (cause: unknown) =>
  new GithubIssueFailedException({ cause });
// To read or to edit can be asked again.
const ISSUE_ERRORS: IErrors = {
  rejected: (reason) => new GithubIssueRejectedException({ reason }),
  failed: issueFailed,
  unanswered: issueFailed,
};
// To create or to comment again may do it twice.
const POST_ERRORS: IErrors = {
  ...ISSUE_ERRORS,
  unanswered: (cause) => new GithubIssueUnconfirmedException({ cause }),
};

// The url of a repository, an issue or a pull request is `/{owner}/{repo}/...`.
const repositoryOf = (url: string) => {
  const [, owner, repo] = new URL(url).pathname.split("/");
  return { owner, repo };
};

const issuePath = ({ repositoryUrl, number }: IGithubIssuePortTarget) => {
  const { owner, repo } = repositoryOf(repositoryUrl);
  return `/repos/${owner}/${repo}/issues/${number}`;
};

const issueSchema = z.object({
  // Missing in a repository with no statuses, where GitHub ignores the write.
  status: z.object({ id: z.int(), name: z.string() }).nullish(),
  closed_at: z.iso.datetime({ offset: true }).nullish(),
  state_reason: z.string().nullish(),
});

/**
 * Writes issues with the token of their author, and reads them with the one of the
 * owner. Nothing is retried.
 */
@Injectable()
export class IssueGithubAdapter implements IGithubIssuePort {
  constructor(
    private readonly tokens: GithubTokenStore,
    private readonly app: GithubApp,
    @Inject(GITHUB_CONFIG_TOKEN) private readonly config: IGithubConfig,
  ) {}

  /** Writes the status, which also closes or reopens the issue. */
  async move(
    issue: IGithubIssuePortTarget,
    column: BoardColumnEnum,
    author: BoardAuthorEnum,
  ): Promise<IGithubIssuePortResult> {
    const path = issuePath(issue);
    const asked = STATUSES[column];
    const { status, closed_at, state_reason } = await this.send(
      "PATCH",
      path,
      { status: asked.name },
      issueSchema,
      MOVE_ERRORS,
      author,
    );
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

  async create(
    repositoryUrl: string,
    { type, title, description }: Parameters<IGithubIssuePort["create"]>[1],
    author: BoardAuthorEnum,
  ): Promise<IGithubIssuePortCreated> {
    const { owner, repo } = repositoryOf(repositoryUrl);
    const created = await this.send(
      "POST",
      `/repos/${owner}/${repo}/issues`,
      { title, body: description, labels: [LABELS[type]] },
      createdSchema,
      POST_ERRORS,
      author,
    );
    return {
      number: created.number,
      title: created.title,
      url: created.html_url,
      openedAt: new Date(created.created_at),
      statusId: created.status ? String(created.status.id) : null,
      statusName: created.status?.name ?? null,
    };
  }

  edit(
    issue: IGithubIssuePortTarget,
    { title, description }: Parameters<IGithubIssuePort["edit"]>[1],
    author: BoardAuthorEnum,
  ): Promise<{ title: string }> {
    return this.send(
      "PATCH",
      issuePath(issue),
      // JSON leaves out the ones that are not given.
      { title, body: description },
      z.object({ title: z.string() }),
      ISSUE_ERRORS,
      author,
    );
  }

  async comment(
    issue: IGithubIssuePortTarget,
    body: string,
    author: BoardAuthorEnum,
  ): Promise<void> {
    await this.send(
      "POST",
      `${issuePath(issue)}/comments`,
      { body },
      z.object({ id: z.int() }),
      POST_ERRORS,
      author,
    );
  }

  async findDetail({
    repositoryUrl,
    number,
  }: IGithubIssuePortTarget): ReturnType<IGithubIssuePort["findDetail"]> {
    const answer = await this.send(
      "POST",
      "/graphql",
      {
        query: DETAIL_QUERY,
        variables: { ...repositoryOf(repositoryUrl), number },
      },
      graphqlSchema,
      ISSUE_ERRORS,
      BoardAuthorEnum.OWNER,
    );
    const issue = "data" in answer ? answer.data.repository?.issue : undefined;
    if (!issue) {
      throw ISSUE_ERRORS.rejected(`GitHub did not give the issue ${number}`);
    }
    return {
      title: issue.title,
      description: issue.body ?? "",
      author: issue.author?.login ?? null,
      comments: issue.comments.nodes.map((comment) => ({
        id: comment.id,
        author: comment.author?.login ?? null,
        body: comment.body,
        createdAt: new Date(comment.createdAt),
      })),
      commentCount: issue.comments.totalCount,
    };
  }

  private async send<T>(
    method: "PATCH" | "POST",
    path: string,
    body: object,
    schema: z.ZodType<T>,
    errors: IErrors,
    author: BoardAuthorEnum,
  ): Promise<T> {
    const token =
      author === BoardAuthorEnum.APP
        ? await this.appToken(errors)
        : await this.ownerToken(errors);
    let status: number;
    let text: string;
    try {
      const response = await fetch(`${this.config.apiUrl}${path}`, {
        method,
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
      throw errors.unanswered(cause);
    }
    const answered = `GitHub answered ${status} to ${method} ${path}`;
    if (status === 401) {
      // Nobody can sign in as the App.
      if (author === BoardAuthorEnum.APP) {
        throw errors.failed(new Error(answered));
      }
      throw new GithubSignInRequiredException(new Error(answered));
    }
    if (status === 429) throw errors.failed(new Error(answered));
    if (status >= 400 && status < 500) throw errors.rejected(answered);
    if (status < 200 || status > 299) {
      throw errors.unanswered(new Error(answered));
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      // Not the error of the parser, which quotes the body.
      throw errors.unanswered(
        new Error(`${answered} with a body that is not JSON`),
      );
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) throw errors.unanswered(parsed.error);
    return parsed.data;
  }

  private async appToken(errors: IErrors): Promise<string> {
    try {
      return await this.app.installationToken();
    } catch (cause) {
      // Nothing was sent.
      throw errors.failed(cause);
    }
  }

  private async ownerToken(errors: IErrors): Promise<string> {
    try {
      return await this.tokens.accessToken();
    } catch (error) {
      // A refresh that got no answer: nothing was sent.
      if (error instanceof ProviderUnavailableException) {
        throw errors.failed(error);
      }
      throw error;
    }
  }
}
