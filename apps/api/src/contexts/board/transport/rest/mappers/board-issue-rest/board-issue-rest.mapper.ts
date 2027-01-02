import { Injectable } from "@nestjs/common";
import type { IBoardItemCreateResult } from "@/contexts/board/application/commands/board-item-create/board-item-create.result";
import type { BoardIssueDetailViewModel } from "@/contexts/board/domain/view-models/board-issue-detail/board-issue-detail.view-model";
import { BoardIssueCreatedRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-issue-created-rest-response/board-issue-created-rest.response.dto";
import { BoardIssueDetailRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-issue-detail-rest-response/board-issue-detail-rest.response.dto";

@Injectable()
export class BoardIssueRestMapper {
  toCreatedResponse(
    result: IBoardItemCreateResult,
  ): BoardIssueCreatedRestResponseDto {
    return {
      id: result.id,
      project: result.project,
      number: result.number,
    };
  }

  toDetailResponse(
    detail: BoardIssueDetailViewModel,
  ): BoardIssueDetailRestResponseDto {
    return {
      id: detail.id,
      title: detail.title,
      description: detail.description,
      author: detail.author,
      comments: detail.comments.map((comment) => ({
        id: comment.id,
        author: comment.author,
        body: comment.body,
        createdAt: comment.createdAt.toISOString(),
      })),
      commentCount: detail.commentCount,
    };
  }
}
