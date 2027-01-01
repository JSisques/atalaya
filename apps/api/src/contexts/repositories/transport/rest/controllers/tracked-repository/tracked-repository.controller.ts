import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Put,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
} from "@nestjs/swagger";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { TRACKED_REPOSITORY_PERMISSIONS } from "@/contexts/repositories/application/constants/tracked-repository-permissions/tracked-repository-permissions.constants";
import { TrackedRepositoryActivateCommand } from "@/contexts/repositories/application/commands/tracked-repository-activate/tracked-repository-activate.command";
import { TrackedRepositoryDeactivateCommand } from "@/contexts/repositories/application/commands/tracked-repository-deactivate/tracked-repository-deactivate.command";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";
import { RepositoryListRestResponseDto } from "@/contexts/repositories/transport/rest/dtos/repository-list-rest-response/repository-list-rest.response.dto";
import { TrackedRepositoryRestMapper } from "@/contexts/repositories/transport/rest/mappers/tracked-repository-rest/tracked-repository-rest.mapper";

/** `Number` alone would also read `0x10` or `1e3`. */
const toId = (id: string) => (/^\d+$/.test(id) ? Number(id) : Number.NaN);

@ApiBearerAuth()
@Controller("repositories")
export class TrackedRepositoryController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: TrackedRepositoryRestMapper,
  ) {}

  @RequirePermissions(TRACKED_REPOSITORY_PERMISSIONS.read)
  @Get()
  @ApiOkResponse({ type: RepositoryListRestResponseDto })
  @ApiProblems(401, 403, 503)
  async find(): Promise<RepositoryListRestResponseDto> {
    return this.mapper.toListResponse(
      await this.queryBus.ask(new RepositoryFindAllQuery()),
    );
  }

  @RequirePermissions(TRACKED_REPOSITORY_PERMISSIONS.write)
  @Put(":id/activation")
  @HttpCode(204)
  @ApiParam({ name: "id", type: "integer" })
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 409, 503)
  async activate(@Param("id") id: string): Promise<void> {
    await this.commandBus.dispatch(
      new TrackedRepositoryActivateCommand({ id: toId(id) }),
    );
  }

  @RequirePermissions(TRACKED_REPOSITORY_PERMISSIONS.write)
  @Delete(":id/activation")
  @HttpCode(204)
  @ApiParam({ name: "id", type: "integer" })
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 409, 503)
  async deactivate(@Param("id") id: string): Promise<void> {
    await this.commandBus.dispatch(
      new TrackedRepositoryDeactivateCommand({ id: toId(id) }),
    );
  }
}
