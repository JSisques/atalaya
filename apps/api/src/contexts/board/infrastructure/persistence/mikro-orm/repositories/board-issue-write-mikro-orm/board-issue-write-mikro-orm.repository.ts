import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { IBoardIssueCreation } from "@/contexts/board/domain/interfaces/board-issue-creation/board-issue-creation.interface";
import type { IBoardIssueRename } from "@/contexts/board/domain/interfaces/board-issue-rename/board-issue-rename.interface";
import type { IBoardIssueWriteRepository } from "@/contexts/board/domain/repositories/board-issue-write/board-issue-write.repository";
import { IssueCreationEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-creation/issue-creation.entity";
import { IssueRenameEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-rename/issue-rename.entity";

/**
 * It writes outside the transaction of the command: what GitHub already did has
 * to be stored, or fail, before the command ends.
 */
@Injectable()
export class BoardIssueWriteMikroOrmRepository implements IBoardIssueWriteRepository {
  constructor(private readonly em: EntityManager) {}

  async saveCreation(creation: IBoardIssueCreation): Promise<void> {
    await this.em.fork().upsert(IssueCreationEntity, creation);
  }

  async saveRename(rename: IBoardIssueRename): Promise<void> {
    await this.em.fork().upsert(IssueRenameEntity, rename);
  }
}
