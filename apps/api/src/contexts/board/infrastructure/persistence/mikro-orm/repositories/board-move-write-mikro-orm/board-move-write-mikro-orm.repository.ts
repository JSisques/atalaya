import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardMove } from "@/contexts/board/domain/interfaces/board-move/board-move.interface";
import type { IBoardMoveWriteRepository } from "@/contexts/board/domain/repositories/board-move-write/board-move-write.repository";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { IssueMoveEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-move/issue-move.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";

@Injectable()
export class BoardMoveWriteMikroOrmRepository implements IBoardMoveWriteRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly mapper: BoardMapper,
  ) {}

  async findIssue(id: string): Promise<IBoardIssue | null> {
    const [record] = await this.em
      .fork({ keepTransactionContext: true })
      .find(BoardIssueEntity, { id });
    return record ? this.mapper.toIssue(record) : null;
  }

  async save(move: IBoardMove): Promise<void> {
    await this.em.upsert(IssueMoveEntity, move);
  }
}
