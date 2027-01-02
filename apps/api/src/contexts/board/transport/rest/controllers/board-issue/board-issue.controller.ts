import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
} from "@nestjs/swagger";
import type { z } from "zod";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { BoardItemCommentCommand } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.command";
import { BoardItemCreateCommand } from "@/contexts/board/application/commands/board-item-create/board-item-create.command";
import { BoardItemEditCommand } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.command";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardIssueDetailFindByIdQuery } from "@/contexts/board/application/queries/board-issue-detail-find-by-id/board-issue-detail-find-by-id.query";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import { boardItemCommentRestRequestSchema } from "@/contexts/board/transport/rest/dtos/board-item-comment-rest-request/board-item-comment-rest.request.dto";
import { boardItemCreateRestRequestSchema } from "@/contexts/board/transport/rest/dtos/board-item-create-rest-request/board-item-create-rest.request.dto";
import { BoardIssueCreatedRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-issue-created-rest-response/board-issue-created-rest.response.dto";
import { boardIssueDetailFindByIdRestRequestSchema } from "@/contexts/board/transport/rest/dtos/board-issue-detail-find-by-id-rest-request/board-issue-detail-find-by-id-rest.request.dto";
import { BoardIssueDetailRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-issue-detail-rest-response/board-issue-detail-rest.response.dto";
import { boardItemEditRestRequestSchema } from "@/contexts/board/transport/rest/dtos/board-item-edit-rest-request/board-item-edit-rest.request.dto";
import { BoardIssueRestMapper } from "@/contexts/board/transport/rest/mappers/board-issue-rest/board-issue-rest.mapper";

@ApiBearerAuth()
@Controller("board")
export class BoardIssueController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: BoardIssueRestMapper,
  ) {}

  @RequirePermissions(BOARD_PERMISSIONS.write)
  @Post("issues")
  @ApiCreatedResponse({ type: BoardIssueCreatedRestResponseDto })
  @ApiProblems(400, 401, 403, 404, 413, 415, 422, 503)
  async create(
    @Body({ schema: boardItemCreateRestRequestSchema })
    body: z.infer<typeof boardItemCreateRestRequestSchema>,
  ): Promise<BoardIssueCreatedRestResponseDto> {
    return this.mapper.toCreatedResponse(
      await this.commandBus.dispatch(
        new BoardItemCreateCommand({ ...body, author: BoardAuthorEnum.OWNER }),
      ),
    );
  }

  @RequirePermissions(BOARD_PERMISSIONS.read)
  @Get("issues/detail")
  @ApiOkResponse({ type: BoardIssueDetailRestResponseDto })
  @ApiProblems(400, 401, 403, 404, 422, 503)
  async detail(
    @Query({ schema: boardIssueDetailFindByIdRestRequestSchema })
    query: z.infer<typeof boardIssueDetailFindByIdRestRequestSchema>,
  ): Promise<BoardIssueDetailRestResponseDto> {
    const { items } = await this.queryBus.ask(
      new BoardIssueDetailFindByIdQuery(query),
    );
    if (!items[0]) throw new BoardItemNotFoundException({ id: query.id });
    return this.mapper.toDetailResponse(items[0]);
  }

  @RequirePermissions(BOARD_PERMISSIONS.write)
  @Patch("issues")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 413, 415, 422, 503)
  async edit(
    @Body({ schema: boardItemEditRestRequestSchema })
    body: z.infer<typeof boardItemEditRestRequestSchema>,
  ): Promise<void> {
    await this.commandBus.dispatch(
      new BoardItemEditCommand({ ...body, author: BoardAuthorEnum.OWNER }),
    );
  }

  @RequirePermissions(BOARD_PERMISSIONS.write)
  @Post("comments")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 413, 415, 422, 503)
  async comment(
    @Body({ schema: boardItemCommentRestRequestSchema })
    body: z.infer<typeof boardItemCommentRestRequestSchema>,
  ): Promise<void> {
    await this.commandBus.dispatch(
      new BoardItemCommentCommand({ ...body, author: BoardAuthorEnum.OWNER }),
    );
  }
}
