import {
  EVENT_STORE,
  MikroOrmEventStore,
  MikroOrmUnitOfWork,
  StoredEventEntity,
  UNIT_OF_WORK,
} from "@jsisques/nestjs-kit/mikro-orm";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EntityManager } from "@mikro-orm/postgresql";
import { Module } from "@nestjs/common";
import { loadGithubConfig } from "@/core/config/github-config";
import { GITHUB_CONFIG_TOKEN } from "@/core/config/github-config-token.constants";
import { RepositoryImportAdvanceHandler } from "@/contexts/history/application/commands/repository-import-advance/repository-import-advance.handler";
import { TimelineProjectHandler } from "@/contexts/history/application/commands/timeline-project/timeline-project.handler";
import { GITHUB_HISTORY_PORT_TOKEN } from "@/contexts/history/application/ports/github-history/github-history.port";
import {
  REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN,
  RepositoryImportBuilderFactory,
} from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import {
  TIMELINE_BUILDER_FACTORY_TOKEN,
  TimelineBuilderFactory,
} from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import { REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN } from "@/contexts/history/domain/repositories/repository-import-write/repository-import-write.repository";
import { TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN } from "@/contexts/history/domain/repositories/timeline-projection-write/timeline-projection-write.repository";
import { TIMELINE_WRITE_REPOSITORY_TOKEN } from "@/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import { HistoryGithubAdapter } from "@/contexts/history/infrastructure/apis/github/history-github/history-github.adapter";
import { PendingRepositoryImportEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/pending-repository-import/pending-repository-import.entity";
import { RepositoryImportEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/repository-import/repository-import.entity";
import { RepositoryImportMapper } from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/repository-import/repository-import.mapper";
import { RepositoryImportWriteMikroOrmRepository } from "@/contexts/history/infrastructure/persistence/mikro-orm/repositories/repository-import-write-mikro-orm/repository-import-write-mikro-orm.repository";
import { CommitEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/commit/commit.entity";
import { IssueEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/issue/issue.entity";
import { PullRequestEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/pull-request/pull-request.entity";
import { ReleaseEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/release/release.entity";
import { TagEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/tag/tag.entity";
import { TimelineProjectionEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/timeline-projection/timeline-projection.entity";
import { TimelineMapper } from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/timeline/timeline.mapper";
import { TimelineProjectionWriteMikroOrmRepository } from "@/contexts/history/infrastructure/persistence/mikro-orm/repositories/timeline-projection-write-mikro-orm/timeline-projection-write-mikro-orm.repository";
import { TIMELINE_EVENT_FACTORIES } from "@/contexts/history/infrastructure/constants/timeline-event-factories/timeline-event-factories.constants";
import { TimelineWriteMikroOrmRepository } from "@/contexts/history/infrastructure/persistence/mikro-orm/repositories/timeline-write-mikro-orm/timeline-write-mikro-orm.repository";
import { RepositoryImportJob } from "@/contexts/history/transport/cron/jobs/repository-import/repository-import.job";
import { TimelineProjectionJob } from "@/contexts/history/transport/cron/jobs/timeline-projection/timeline-projection.job";

const INFRASTRUCTURE_ENTITIES = [
  StoredEventEntity,
  RepositoryImportEntity,
  PendingRepositoryImportEntity,
  IssueEntity,
  PullRequestEntity,
  CommitEntity,
  ReleaseEntity,
  TagEntity,
  TimelineProjectionEntity,
];

const COMMAND_HANDLERS = [
  RepositoryImportAdvanceHandler,
  TimelineProjectHandler,
];

const DOMAIN_BUILDERS = [
  TimelineBuilderFactory,
  {
    provide: TIMELINE_BUILDER_FACTORY_TOKEN,
    useExisting: TimelineBuilderFactory,
  },
  {
    provide: REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN,
    useClass: RepositoryImportBuilderFactory,
  },
];

const INFRASTRUCTURE_MAPPERS = [RepositoryImportMapper, TimelineMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  // It hides the store of core in this module, which knows no event.
  {
    provide: EVENT_STORE,
    useFactory: (em: EntityManager, unitOfWork: MikroOrmUnitOfWork) =>
      new MikroOrmEventStore(em, unitOfWork, TIMELINE_EVENT_FACTORIES),
    inject: [EntityManager, UNIT_OF_WORK],
  },
  {
    provide: TIMELINE_WRITE_REPOSITORY_TOKEN,
    useClass: TimelineWriteMikroOrmRepository,
  },
  {
    provide: REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN,
    useClass: RepositoryImportWriteMikroOrmRepository,
  },
  {
    provide: TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN,
    useClass: TimelineProjectionWriteMikroOrmRepository,
  },
];

const INFRASTRUCTURE_ADAPTERS = [
  // Here and not in core, because another worker may not read GitHub.
  {
    provide: GITHUB_CONFIG_TOKEN,
    useFactory: () => loadGithubConfig(process.env),
  },
  { provide: GITHUB_HISTORY_PORT_TOKEN, useClass: HistoryGithubAdapter },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const CRON_PROVIDERS = [RepositoryImportJob, TimelineProjectionJob];

@Module({
  imports: [...INFRASTRUCTURE_MODULES],
  providers: [
    ...COMMAND_HANDLERS,
    ...DOMAIN_BUILDERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...INFRASTRUCTURE_ADAPTERS,
    ...CRON_PROVIDERS,
  ],
})
export class HistoryModule {}
