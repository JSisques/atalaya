import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BoardItemCommentCommand } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.command";
import type { IBoardItemCommentResult } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.result";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { boardItemCommentSchema } from "@/contexts/board/transport/mcp/schemas/board-item-comment/board-item-comment.schema";

@RequirePermissions(BOARD_PERMISSIONS.write)
@McpTool()
export class BoardItemCommentTool implements IMcpTool<IBoardItemCommentResult> {
  readonly name = "board-item-comment";
  readonly description =
    "Comments an issue of the board. " +
    "GitHub shows the App as the author. " +
    "After GITHUB_ISSUE_UNCONFIRMED it may have been done: look in GitHub before you try again";
  readonly inputSchema = z.toJSONSchema(boardItemCommentSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardIssueMcpMapper) {}

  async createMessage(input: unknown) {
    return new BoardItemCommentCommand({
      ...(await validateInput(boardItemCommentSchema, input)),
      author: BoardAuthorEnum.APP,
    });
  }

  serializeResult(result: IBoardItemCommentResult): string {
    return JSON.stringify(this.mapper.toChangedResponse(result));
  }
}
