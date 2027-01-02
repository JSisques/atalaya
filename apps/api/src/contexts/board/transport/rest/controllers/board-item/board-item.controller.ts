import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Body, Controller, Get, HttpCode, Inject, Post } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
} from "@nestjs/swagger";
import type { z } from "zod";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { BoardItemMoveCommand } from "@/contexts/board/application/commands/board-item-move/board-item-move.command";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardItemFindAllQuery } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.query";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { boardItemMoveRestRequestSchema } from "@/contexts/board/transport/rest/dtos/board-item-move-rest-request/board-item-move-rest.request.dto";
import { BoardListRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-list-rest-response/board-list-rest.response.dto";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";

@ApiBearerAuth()
@Controller("board")
export class BoardItemController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: BoardItemRestMapper,
  ) {}

  @RequirePermissions(BOARD_PERMISSIONS.read)
  @Get()
  @ApiOkResponse({ type: BoardListRestResponseDto })
  @ApiProblems(401, 403)
  async find(): Promise<BoardListRestResponseDto> {
    return this.mapper.toListResponse(
      await this.queryBus.ask(new BoardItemFindAllQuery()),
    );
  }

  @RequirePermissions(BOARD_PERMISSIONS.write)
  @Post("moves")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 413, 415, 422, 503)
  async move(
    @Body({ schema: boardItemMoveRestRequestSchema })
    body: z.infer<typeof boardItemMoveRestRequestSchema>,
  ): Promise<void> {
    await this.commandBus.dispatch(
      new BoardItemMoveCommand({ ...body, author: BoardAuthorEnum.OWNER }),
    );
  }
}
