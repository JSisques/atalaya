import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { REPOSITORY_CATALOG_PORT_TOKEN } from "@/contexts/projects/application/ports/repository-catalog/repository-catalog.port";
import { ProjectFindAllHandler } from "@/contexts/projects/application/queries/project-find-all/project-find-all.handler";
import { PROJECT_READ_REPOSITORY_TOKEN } from "@/contexts/projects/domain/repositories/project-read/project-read.repository";
import { RepositoryCatalogAdapter } from "@/contexts/projects/infrastructure/contexts/repositories/repository-catalog/repository-catalog.adapter";
import { ProjectReleaseEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-release/project-release.entity";
import { ProjectTagEntity } from "@/contexts/projects/infrastructure/persistence/mikro-orm/entities/project-tag/project-tag.entity";
import { ProjectMapper } from "@/contexts/projects/infrastructure/persistence/mikro-orm/mappers/project/project.mapper";
import { ProjectReadMikroOrmRepository } from "@/contexts/projects/infrastructure/persistence/mikro-orm/repositories/project-read-mikro-orm/project-read-mikro-orm.repository";
import { ProjectMcpMapper } from "@/contexts/projects/transport/mcp/mappers/project-mcp/project-mcp.mapper";
import { ProjectFindAllTool } from "@/contexts/projects/transport/mcp/tools/project-find-all/project-find-all.tool";
import { ProjectController } from "@/contexts/projects/transport/rest/controllers/project/project.controller";
import { ProjectRestMapper } from "@/contexts/projects/transport/rest/mappers/project-rest/project-rest.mapper";

const INFRASTRUCTURE_ENTITIES = [ProjectReleaseEntity, ProjectTagEntity];

const QUERY_HANDLERS = [ProjectFindAllHandler];

const INFRASTRUCTURE_MAPPERS = [ProjectMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: PROJECT_READ_REPOSITORY_TOKEN,
    useClass: ProjectReadMikroOrmRepository,
  },
];

const INFRASTRUCTURE_ADAPTERS = [
  {
    provide: REPOSITORY_CATALOG_PORT_TOKEN,
    useClass: RepositoryCatalogAdapter,
  },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const REST_CONTROLLERS = [ProjectController];

const REST_PROVIDERS = [ProjectRestMapper];

const MCP_PROVIDERS = [ProjectMcpMapper];

const MCP_TOOLS = [ProjectFindAllTool];

@Module({
  imports: [...INFRASTRUCTURE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [
    ...QUERY_HANDLERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...INFRASTRUCTURE_ADAPTERS,
    ...REST_PROVIDERS,
    ...MCP_PROVIDERS,
    ...MCP_TOOLS,
  ],
})
export class ProjectsModule {}
