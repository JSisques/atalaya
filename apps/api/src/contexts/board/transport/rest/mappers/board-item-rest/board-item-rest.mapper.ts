import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Injectable } from "@nestjs/common";
import type { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-item-rest-response/board-item-rest.response.dto";
import { BoardListRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-list-rest-response/board-list-rest.response.dto";

@Injectable()
export class BoardItemRestMapper {
  toListResponse(
    result: PaginatedResult<BoardItemViewModel>,
  ): BoardListRestResponseDto {
    return { items: result.items.map((item) => this.toResponse(item)) };
  }

  private toResponse(item: BoardItemViewModel): BoardItemRestResponseDto {
    return {
      id: item.id,
      type: item.type,
      project: item.project,
      number: item.number,
      title: item.title,
      url: item.url,
      column: item.column,
      status: item.status,
      closeReason: item.closeReason,
      draft: item.draft,
      pullRequests: item.pullRequests.map((pullRequest) => ({
        project: pullRequest.project,
        number: pullRequest.number,
        title: pullRequest.title,
        url: pullRequest.url,
        state: pullRequest.state,
      })),
    };
  }
}
