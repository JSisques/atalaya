import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardPullRequest } from "@/contexts/board/domain/interfaces/board-pull-request/board-pull-request.interface";
import type { IBoardReadRepository } from "@/contexts/board/domain/repositories/board-read/board-read.repository";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { BoardPullRequestEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-pull-request/board-pull-request.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";

@Injectable()
export class BoardReadMikroOrmRepository implements IBoardReadRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly mapper: BoardMapper,
  ) {}

  async findIssue(id: string): Promise<IBoardIssue | null> {
    const [record] = await this.em.fork().find(BoardIssueEntity, { id });
    return record ? this.mapper.toIssue(record) : null;
  }

  async findIssues(closedSince: Date): Promise<IBoardIssue[]> {
    const records = await this.em.fork().find(BoardIssueEntity, {
      $or: [{ closedAt: null }, { closedAt: { $gte: closedSince } }],
    });
    return records.map((record) => this.mapper.toIssue(record));
  }

  async findPullRequests(ids: string[]): Promise<IBoardPullRequest[]> {
    const records = await this.em.fork().find(BoardPullRequestEntity, {
      $or: [{ closedAt: null, mergedAt: null }, { id: { $in: ids } }],
    });
    return records.map((record) => this.mapper.toPullRequest(record));
  }
}
