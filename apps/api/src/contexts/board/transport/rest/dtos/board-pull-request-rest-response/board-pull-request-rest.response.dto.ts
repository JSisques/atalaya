import { ApiProperty } from "@nestjs/swagger";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";

export class BoardPullRequestRestResponseDto {
  @ApiProperty({ description: "The name of its repository" })
  project!: string;

  @ApiProperty()
  number!: number;

  @ApiProperty()
  title!: string;

  @ApiProperty({ format: "uri" })
  url!: string;

  @ApiProperty({ enum: BoardPullRequestStateEnum })
  state!: BoardPullRequestStateEnum;
}
