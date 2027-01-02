import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { SessionModule } from "@/core/session/session.module";
import { BoardItemMoveHandler } from "@/contexts/board/application/commands/board-item-move/board-item-move.handler";
import { GITHUB_ISSUE_PORT_TOKEN } from "@/contexts/board/application/ports/github-issue/github-issue.port";
import { BOARD_MOVE_WRITE_REPOSITORY_TOKEN } from "@/contexts/board/domain/repositories/board-move-write/board-move-write.repository";
import { IssueGithubAdapter } from "@/contexts/board/infrastructure/apis/github/issue-github/issue-github.adapter";
import { IssueMoveEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-move/issue-move.entity";
import { BoardMoveWriteMikroOrmRepository } from "@/contexts/board/infrastructure/persistence/mikro-orm/repositories/board-move-write-mikro-orm/board-move-write-mikro-orm.repository";
import { BOARD_READ_REPOSITORY_TOKEN } from "@/contexts/board/domain/repositories/board-read/board-read.repository";
import { BoardItemFindAllHandler } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.handler";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { BoardPullRequestEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-pull-request/board-pull-request.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";
import { BoardReadMikroOrmRepository } from "@/contexts/board/infrastructure/persistence/mikro-orm/repositories/board-read-mikro-orm/board-read-mikro-orm.repository";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";
import { BoardItemController } from "@/contexts/board/transport/rest/controllers/board-item/board-item.controller";

const INFRASTRUCTURE_ENTITIES = [
  BoardIssueEntity,
  BoardPullRequestEntity,
  IssueMoveEntity,
];

const COMMAND_HANDLERS = [BoardItemMoveHandler];

const QUERY_HANDLERS = [BoardItemFindAllHandler];

const INFRASTRUCTURE_MAPPERS = [BoardMapper];

const INFRASTRUCTURE_REPOSITORIES = [
  {
    provide: BOARD_READ_REPOSITORY_TOKEN,
    useClass: BoardReadMikroOrmRepository,
  },
  {
    provide: BOARD_MOVE_WRITE_REPOSITORY_TOKEN,
    useClass: BoardMoveWriteMikroOrmRepository,
  },
];

const INFRASTRUCTURE_ADAPTERS = [
  { provide: GITHUB_ISSUE_PORT_TOKEN, useClass: IssueGithubAdapter },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const CORE_MODULES = [
  // It gives the token of the owner.
  SessionModule,
  HttpErrorsModule.forFeature({
    BOARD_ITEM_NOT_FOUND: 404,
    GITHUB_MOVE_REJECTED: 422,
    GITHUB_MOVE_FAILED: 503,
  }),
];

const REST_CONTROLLERS = [BoardItemController];

const REST_PROVIDERS = [BoardItemRestMapper];

@Module({
  imports: [...INFRASTRUCTURE_MODULES, ...CORE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [
    ...COMMAND_HANDLERS,
    ...QUERY_HANDLERS,
    ...INFRASTRUCTURE_MAPPERS,
    ...INFRASTRUCTURE_REPOSITORIES,
    ...INFRASTRUCTURE_ADAPTERS,
    ...REST_PROVIDERS,
  ],
})
export class BoardModule {}
