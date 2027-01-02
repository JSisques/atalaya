import { ApiProperty } from "@nestjs/swagger";

export class BoardIssueCommentRestResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Null for a deleted account",
  })
  author!: string | null;

  @ApiProperty()
  body!: string;

  @ApiProperty({ format: "date-time" })
  createdAt!: string;
}
