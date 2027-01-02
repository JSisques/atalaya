import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { GithubAppModule } from "@/core/github/github-app.module";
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
import { BoardItemCommentHandler } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.handler";
import { BoardItemCreateHandler } from "@/contexts/board/application/commands/board-item-create/board-item-create.handler";
import { BoardItemEditHandler } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.handler";
import { REPOSITORY_CATALOG_PORT_TOKEN } from "@/contexts/board/application/ports/repository-catalog/repository-catalog.port";
import { BoardIssueDetailFindByIdHandler } from "@/contexts/board/application/queries/board-issue-detail-find-by-id/board-issue-detail-find-by-id.handler";
import { BOARD_ISSUE_WRITE_REPOSITORY_TOKEN } from "@/contexts/board/domain/repositories/board-issue-write/board-issue-write.repository";
import { RepositoryCatalogAdapter } from "@/contexts/board/infrastructure/contexts/repositories/repository-catalog/repository-catalog.adapter";
import { IssueCreationEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-creation/issue-creation.entity";
import { IssueRenameEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-rename/issue-rename.entity";
import { BoardIssueWriteMikroOrmRepository } from "@/contexts/board/infrastructure/persistence/mikro-orm/repositories/board-issue-write-mikro-orm/board-issue-write-mikro-orm.repository";
import { BoardIssueController } from "@/contexts/board/transport/rest/controllers/board-issue/board-issue.controller";
import { BoardIssueRestMapper } from "@/contexts/board/transport/rest/mappers/board-issue-rest/board-issue-rest.mapper";
import { BoardItemMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-item-mcp/board-item-mcp.mapper";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { BoardItemCountByColumnTool } from "@/contexts/board/transport/mcp/tools/board-item-count-by-column/board-item-count-by-column.tool";
import { BoardItemFindIssuesTool } from "@/contexts/board/transport/mcp/tools/board-item-find-issues/board-item-find-issues.tool";
import { BoardItemFindPullRequestsTool } from "@/contexts/board/transport/mcp/tools/board-item-find-pull-requests/board-item-find-pull-requests.tool";
import { BoardItemCreateTool } from "@/contexts/board/transport/mcp/tools/board-item-create/board-item-create.tool";
import { BoardItemEditTool } from "@/contexts/board/transport/mcp/tools/board-item-edit/board-item-edit.tool";
import { BoardItemCommentTool } from "@/contexts/board/transport/mcp/tools/board-item-comment/board-item-comment.tool";
import { BoardItemMoveTool } from "@/contexts/board/transport/mcp/tools/board-item-move/board-item-move.tool";
import { BoardItemCloseTool } from "@/contexts/board/transport/mcp/tools/board-item-close/board-item-close.tool";

const INFRASTRUCTURE_ENTITIES = [
  BoardIssueEntity,
  BoardPullRequestEntity,
  IssueMoveEntity,
  IssueCreationEntity,
  IssueRenameEntity,
];

const COMMAND_HANDLERS = [
  BoardItemMoveHandler,
  BoardItemCreateHandler,
  BoardItemEditHandler,
  BoardItemCommentHandler,
];

const QUERY_HANDLERS = [
  BoardItemFindAllHandler,
  BoardIssueDetailFindByIdHandler,
];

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
  {
    provide: BOARD_ISSUE_WRITE_REPOSITORY_TOKEN,
    useClass: BoardIssueWriteMikroOrmRepository,
  },
];

const INFRASTRUCTURE_ADAPTERS = [
  { provide: GITHUB_ISSUE_PORT_TOKEN, useClass: IssueGithubAdapter },
  {
    provide: REPOSITORY_CATALOG_PORT_TOKEN,
    useClass: RepositoryCatalogAdapter,
  },
];

const INFRASTRUCTURE_MODULES = [
  MikroOrmModule.forFeature(INFRASTRUCTURE_ENTITIES),
];

const CORE_MODULES = [
  // It gives the token of the owner.
  SessionModule,
  // And this one, the token of the App.
  GithubAppModule,
  HttpErrorsModule.forFeature({
    BOARD_ITEM_NOT_FOUND: 404,
    GITHUB_MOVE_REJECTED: 422,
    GITHUB_MOVE_FAILED: 503,
    BOARD_REPOSITORY_NOT_FOUND: 404,
    BOARD_REPOSITORY_AMBIGUOUS: 409,
    GITHUB_ISSUE_REJECTED: 422,
    GITHUB_ISSUE_FAILED: 503,
    GITHUB_ISSUE_UNCONFIRMED: 503,
  }),
];

const REST_CONTROLLERS = [BoardItemController, BoardIssueController];

const REST_PROVIDERS = [BoardItemRestMapper, BoardIssueRestMapper];

const MCP_PROVIDERS = [BoardItemMcpMapper, BoardIssueMcpMapper];

const MCP_TOOLS = [
  BoardItemCountByColumnTool,
  BoardItemFindIssuesTool,
  BoardItemFindPullRequestsTool,
  BoardItemCreateTool,
  BoardItemEditTool,
  BoardItemCommentTool,
  BoardItemMoveTool,
  BoardItemCloseTool,
];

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
    ...MCP_PROVIDERS,
    ...MCP_TOOLS,
  ],
})
export class BoardModule {}
