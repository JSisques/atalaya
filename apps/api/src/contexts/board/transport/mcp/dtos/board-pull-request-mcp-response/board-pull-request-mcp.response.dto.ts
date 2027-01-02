import type { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import type { BoardPullRequestIssueMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-pull-request-issue-mcp-response/board-pull-request-issue-mcp.response.dto";

export class BoardPullRequestMcpResponseDto {
  project!: string;
  number!: number;
  title!: string;
  url!: string;
  state!: BoardPullRequestStateEnum;
  issues!: BoardPullRequestIssueMcpResponseDto[];
}
