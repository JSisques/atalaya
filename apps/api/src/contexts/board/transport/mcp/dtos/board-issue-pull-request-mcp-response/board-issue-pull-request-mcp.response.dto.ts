import type { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";

export class BoardIssuePullRequestMcpResponseDto {
  project!: string;
  number!: number;
  state!: BoardPullRequestStateEnum;
}
