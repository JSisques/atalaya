import { ApiProperty } from "@nestjs/swagger";
import { BoardIssueCommentRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-issue-comment-rest-response/board-issue-comment-rest.response.dto";

export class BoardIssueDetailRestResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty({ description: "Empty when the issue has none" })
  description!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Null for a deleted account",
  })
  author!: string | null;

  @ApiProperty({
    type: [BoardIssueCommentRestResponseDto],
    description: "The last 100, oldest first",
  })
  comments!: BoardIssueCommentRestResponseDto[];

  @ApiProperty({ description: "How many it has in GitHub" })
  commentCount!: number;
}
