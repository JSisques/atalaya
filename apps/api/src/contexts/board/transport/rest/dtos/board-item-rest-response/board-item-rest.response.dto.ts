import { ApiProperty } from "@nestjs/swagger";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-pull-request-rest-response/board-pull-request-rest.response.dto";

export class BoardItemRestResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: BoardItemTypeEnum })
  type!: BoardItemTypeEnum;

  @ApiProperty({ description: "The name of its repository" })
  project!: string;

  @ApiProperty()
  number!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty({ format: "uri" })
  url!: string;

  @ApiProperty({ enum: BoardColumnEnum })
  column!: BoardColumnEnum;

  @ApiProperty({ type: String, nullable: true })
  status!: string | null;

  @ApiProperty({
    type: String,
    enum: [...Object.values(BoardCloseReasonEnum), null],
    nullable: true,
  })
  closeReason!: BoardCloseReasonEnum | null;

  @ApiProperty()
  draft!: boolean;

  @ApiProperty({ type: [BoardPullRequestRestResponseDto] })
  pullRequests!: BoardPullRequestRestResponseDto[];
}
