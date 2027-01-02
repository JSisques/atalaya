import { ApiProperty } from "@nestjs/swagger";

export class BoardIssueCreatedRestResponseDto {
  @ApiProperty({ description: "The one of its card" })
  id!: string;

  @ApiProperty({ description: "The name of its repository" })
  project!: string;

  @ApiProperty()
  number!: number;
}
