import type { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";

/** A stored pull request of an active repository. */
export interface IBoardPullRequest {
  id: string;
  number: number;
  title: string;
  url: string;
  /** The url of the newest row of its repository, which has its current name. */
  repositoryUrl: string;
  openedAt: Date;
  state: BoardPullRequestStateEnum;
  labels: string[];
}
