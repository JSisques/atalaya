import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { GithubAppModule } from "@/core/github/github-app.module";
import {
  TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN,
  TrackedRepositoryBuilderFactory,
} from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { GITHUB_INSTALLATION_PORT_TOKEN } from "@/contexts/repositories/application/ports/github-installation/github-installation.port";
import { TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN } from "@/contexts/repositories/domain/repositories/tracked-repository-write/tracked-repository-write.repository";
import { TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN } from "@/contexts/repositories/domain/repositories/tracked-repository-read/tracked-repository-read.repository";
import { TrackedRepositoryActivateHandler } from "@/contexts/repositories/application/commands/tracked-repository-activate/tracked-repository-activate.handler";
import { TrackedRepositoryDeactivateHandler } from "@/contexts/repositories/application/commands/tracked-repository-deactivate/tracked-repository-deactivate.handler";
import { RepositoryFindAllHandler } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.handler";
import { InstallationGithubAdapter } from "@/contexts/repositories/infrastructure/apis/github/installation-github/installation-github.adapter";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";
import { TrackedRepositoryWriteMikroOrmRepository } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/repositories/tracked-repository-write-mikro-orm/tracked-repository-write-mikro-orm.repository";
import { TrackedRepositoryReadMikroOrmRepository } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/repositories/tracked-repository-read-mikro-orm/tracked-repository-read-mikro-orm.repository";
import { TrackedRepositoryRestMapper } from "@/contexts/repositories/transport/rest/mappers/tracked-repository-rest/tracked-repository-rest.mapper";
import { TrackedRepositoryController } from "@/contexts/repositories/transport/rest/controllers/tracked-repository/tracked-repository.controller";

const INFRASTRUCTURE_ENTITIES = [TrackedRepositoryEntity];

const COMMAND_HANDLERS = [
  TrackedRepositoryActivateHandler,
  TrackedRepositoryDeactivateHandler,
];

const QUERY_HANDLERS = [RepositoryFindAllHandler];

const DOMAIN_BUILDERS = [
  {
    provide: TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN,
    useClass: TrackedRepositoryBuilderFactory,
  },
];

const INFRASTRUCTURE_MAPPERS = [TrackedRepositoryMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN,
    useClass: TrackedRepositoryWriteMikroOrmRepository,
  },
  {
    provide: TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN,
    useClass: TrackedRepositoryReadMikroOrmRepository,
  },
];

const INFRASTRUCTURE_ADAPTERS = [
  {
    provide: GITHUB_INSTALLATION_PORT_TOKEN,
    useClass: InstallationGithubAdapter,
  },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const CORE_MODULES = [
  GithubAppModule,
  // The status of each exception, for all the transports.
  HttpErrorsModule.forFeature({
    REPOSITORY_NOT_FOUND: 404,
  }),
];

const REST_CONTROLLERS = [TrackedRepositoryController];

const REST_PROVIDERS = [TrackedRepositoryRestMapper];

// Each transport has its own constants, so it can be removed alone.
@Module({
  imports: [...INFRASTRUCTURE_MODULES, ...CORE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [
    ...COMMAND_HANDLERS,
    ...QUERY_HANDLERS,
    ...DOMAIN_BUILDERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...INFRASTRUCTURE_ADAPTERS,
    ...REST_PROVIDERS,
  ],
})
export class RepositoriesModule {}
