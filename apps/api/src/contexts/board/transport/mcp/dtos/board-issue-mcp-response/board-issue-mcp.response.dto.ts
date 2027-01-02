import type { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import type { BoardIssuePullRequestMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-issue-pull-request-mcp-response/board-issue-pull-request-mcp.response.dto";

export class BoardIssueMcpResponseDto {
  id!: string;
  project!: string;
  number!: number;
  title!: string;
  url!: string;
  column!: BoardColumnEnum;
  status!: string | null;
  closeReason!: BoardCloseReasonEnum | null;
  pullRequests!: BoardIssuePullRequestMcpResponseDto[];
}
