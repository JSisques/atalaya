import { Injectable } from "@nestjs/common";
import type { IBoardItemCreateResult } from "@/contexts/board/application/commands/board-item-create/board-item-create.result";
import type { BoardIssueChangedMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-issue-changed-mcp-response/board-issue-changed-mcp.response.dto";
import type { BoardIssueCreatedMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-issue-created-mcp-response/board-issue-created-mcp.response.dto";

@Injectable()
export class BoardIssueMcpMapper {
  toCreatedResponse(
    result: IBoardItemCreateResult,
  ): BoardIssueCreatedMcpResponseDto {
    return {
      id: result.id,
      project: result.project,
      number: result.number,
    };
  }

  /** Of an issue that was edited, commented, moved or closed. */
  toChangedResponse(result: { id: string }): BoardIssueChangedMcpResponseDto {
    return { id: result.id };
  }
}
