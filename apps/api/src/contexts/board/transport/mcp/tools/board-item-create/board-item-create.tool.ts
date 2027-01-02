import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BoardItemCreateCommand } from "@/contexts/board/application/commands/board-item-create/board-item-create.command";
import type { IBoardItemCreateResult } from "@/contexts/board/application/commands/board-item-create/board-item-create.result";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { boardItemCreateSchema } from "@/contexts/board/transport/mcp/schemas/board-item-create/board-item-create.schema";

@RequirePermissions(BOARD_PERMISSIONS.write)
@McpTool()
export class BoardItemCreateTool implements IMcpTool<IBoardItemCreateResult> {
  readonly name = "board-item-create";
  readonly description =
    "Creates an issue in a repository of the board, and answers its id, its project and its number. " +
    "GitHub shows the App as its author. " +
    "After GITHUB_ISSUE_UNCONFIRMED it may have been done: look in GitHub before you try again";
  readonly inputSchema = z.toJSONSchema(boardItemCreateSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardIssueMcpMapper) {}

  async createMessage(input: unknown) {
    const fields = await validateInput(boardItemCreateSchema, input);
    return new BoardItemCreateCommand({
      ...fields,
      description: fields.description ?? "",
      author: BoardAuthorEnum.APP,
    });
  }

  serializeResult(result: IBoardItemCreateResult): string {
    return JSON.stringify(this.mapper.toCreatedResponse(result));
  }
}
