import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { BOARD_READ_REPOSITORY_TOKEN } from "@/contexts/board/domain/repositories/board-read/board-read.repository";
import { BoardItemFindAllHandler } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.handler";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { BoardPullRequestEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-pull-request/board-pull-request.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";
import { BoardReadMikroOrmRepository } from "@/contexts/board/infrastructure/persistence/mikro-orm/repositories/board-read-mikro-orm/board-read-mikro-orm.repository";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";
import { BoardItemController } from "@/contexts/board/transport/rest/controllers/board-item/board-item.controller";

const INFRASTRUCTURE_ENTITIES = [BoardIssueEntity, BoardPullRequestEntity];

const QUERY_HANDLERS = [BoardItemFindAllHandler];

const INFRASTRUCTURE_MAPPERS = [BoardMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: BOARD_READ_REPOSITORY_TOKEN,
    useClass: BoardReadMikroOrmRepository,
  },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const REST_CONTROLLERS = [BoardItemController];

const REST_PROVIDERS = [BoardItemRestMapper];

@Module({
  imports: [...INFRASTRUCTURE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [
    ...QUERY_HANDLERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...REST_PROVIDERS,
  ],
})
export class BoardModule {}
