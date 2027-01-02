import type { InferEntity } from "@mikro-orm/core";
import { Injectable } from "@nestjs/common";
import type { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardPullRequest } from "@/contexts/board/domain/interfaces/board-pull-request/board-pull-request.interface";
import type { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import type { BoardPullRequestEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-pull-request/board-pull-request.entity";

// Ids of the statuses of GitHub, the same in every repository.
const STATUS_COLUMNS = new Map([
  ["4", BoardColumnEnum.IN_PROGRESS],
  ["8", BoardColumnEnum.IN_REVIEW],
]);

@Injectable()
export class BoardMapper {
  toIssue(record: InferEntity<typeof BoardIssueEntity>): IBoardIssue {
    return {
      id: record.id,
      number: record.number,
      title: record.title,
      url: record.url,
      repositoryUrl: record.repositoryUrl,
      openedAt: record.openedAt,
      closedAt: record.closedAt ?? null,
      closeReason: (record.closeReason ?? null) as BoardCloseReasonEnum | null,
      statusColumn:
        STATUS_COLUMNS.get(record.statusId ?? "") ?? BoardColumnEnum.BACKLOG,
      status: record.statusName ?? null,
      pullRequests: record.pullRequests,
      workerTitle: record.workerTitle,
      workerStatusId: record.workerStatusId ?? null,
      workerClosedAt: record.workerClosedAt ?? null,
    };
  }

  toPullRequest(
    record: InferEntity<typeof BoardPullRequestEntity>,
  ): IBoardPullRequest {
    return {
      id: record.id,
      number: record.number,
      title: record.title,
      url: record.url,
      repositoryUrl: record.repositoryUrl,
      openedAt: record.openedAt,
      state: this.toState(record),
      labels: record.labels,
    };
  }

  private toState({
    draft,
    closedAt,
    mergedAt,
  }: InferEntity<typeof BoardPullRequestEntity>): BoardPullRequestStateEnum {
    if (mergedAt) return BoardPullRequestStateEnum.MERGED;
    if (closedAt) return BoardPullRequestStateEnum.CLOSED;
    return draft
      ? BoardPullRequestStateEnum.DRAFT
      : BoardPullRequestStateEnum.OPEN;
  }
}
