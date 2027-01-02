import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import type { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import type { BoardColumnCountMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-column-count-mcp-response/board-column-count-mcp.response.dto";
import type { BoardIssueMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-issue-mcp-response/board-issue-mcp.response.dto";
import type { BoardPullRequestMcpResponseDto } from "@/contexts/board/transport/mcp/dtos/board-pull-request-mcp-response/board-pull-request-mcp.response.dto";

@Injectable()
export class BoardItemMcpMapper {
  /** How many cards each project has in each column. */
  toColumnCounts(
    result: PaginatedResult<BoardItemViewModel>,
  ): BoardColumnCountMcpResponseDto[] {
    const counts = new Map<string, BoardColumnCountMcpResponseDto>();
    for (const { project, column } of result.items) {
      const count = counts.get(project) ?? {
        project,
        [BoardColumnEnum.BACKLOG]: 0,
        [BoardColumnEnum.IN_PROGRESS]: 0,
        [BoardColumnEnum.IN_REVIEW]: 0,
        [BoardColumnEnum.DONE]: 0,
      };
      count[column] += 1;
      counts.set(project, count);
    }
    return [...counts.values()];
  }

  toIssues(
    result: PaginatedResult<BoardItemViewModel>,
  ): BoardIssueMcpResponseDto[] {
    return result.items
      .filter(({ type }) => type === BoardItemTypeEnum.ISSUE)
      .map((item) => ({
        id: item.id,
        project: item.project,
        number: item.number,
        title: item.title,
        url: item.url,
        column: item.column,
        status: item.status,
        closeReason: item.closeReason,
        pullRequests: item.pullRequests.map(({ project, number, state }) => ({
          project,
          number,
          state,
        })),
      }));
  }

  /** The ones of the issues, and the ones with their own card, each one once. */
  toPullRequests(
    result: PaginatedResult<BoardItemViewModel>,
  ): BoardPullRequestMcpResponseDto[] {
    const found = new Map<string, BoardPullRequestMcpResponseDto>();
    for (const item of result.items) {
      if (item.type === BoardItemTypeEnum.PULL_REQUEST) {
        found.set(item.url, {
          project: item.project,
          number: item.number,
          title: item.title,
          url: item.url,
          // Only an open one has its own card.
          state: item.draft
            ? BoardPullRequestStateEnum.DRAFT
            : BoardPullRequestStateEnum.OPEN,
          issues: [],
        });
      }
      for (const { project, number, title, url, state } of item.pullRequests) {
        const pullRequest = found.get(url) ?? {
          project,
          number,
          title,
          url,
          state,
          issues: [],
        };
        pullRequest.issues.push({ project: item.project, number: item.number });
        found.set(url, pullRequest);
      }
    }
    return [...found.values()];
  }
}
