import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Controller, Get, Inject } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse } from "@nestjs/swagger";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardItemFindAllQuery } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.query";
import { BoardListRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-list-rest-response/board-list-rest.response.dto";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";

@ApiBearerAuth()
@Controller("board")
export class BoardItemController {
  constructor(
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
}
