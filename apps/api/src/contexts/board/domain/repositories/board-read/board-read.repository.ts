import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardPullRequest } from "@/contexts/board/domain/interfaces/board-pull-request/board-pull-request.interface";

export const BOARD_READ_REPOSITORY_TOKEN = Symbol(
  "BOARD_READ_REPOSITORY_TOKEN",
);

/** What the board reads, all of it of active repositories. */
export interface IBoardReadRepository {
  /** The stored issue of an active repository, whenever it was closed. */
  findIssue(id: string): Promise<IBoardIssue | null>;
  /** The open issues, and the ones closed since `closedSince`. */
  findIssues(closedSince: Date): Promise<IBoardIssue[]>;
  /** The open pull requests, and the ones with these ids. */
  findPullRequests(ids: string[]): Promise<IBoardPullRequest[]>;
}
