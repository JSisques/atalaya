import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Controller, Get, Inject } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse } from "@nestjs/swagger";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { PROJECT_PERMISSIONS } from "@/contexts/projects/application/constants/project-permissions/project-permissions.constants";
import { ProjectFindAllQuery } from "@/contexts/projects/application/queries/project-find-all/project-find-all.query";
import { ProjectListRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-list-rest-response/project-list-rest.response.dto";
import { ProjectRestMapper } from "@/contexts/projects/transport/rest/mappers/project-rest/project-rest.mapper";

@ApiBearerAuth()
@Controller("projects")
export class ProjectController {
  constructor(
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: ProjectRestMapper,
  ) {}

  @RequirePermissions(PROJECT_PERMISSIONS.read)
  @Get()
  @ApiOkResponse({ type: ProjectListRestResponseDto })
  @ApiProblems(401, 403, 503)
  async find(): Promise<ProjectListRestResponseDto> {
    return this.mapper.toListResponse(
      await this.queryBus.ask(new ProjectFindAllQuery()),
    );
  }
}
