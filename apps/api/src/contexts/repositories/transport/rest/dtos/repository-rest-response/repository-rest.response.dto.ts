import { ApiProperty } from "@nestjs/swagger";

export class RepositoryRestResponseDto {
  @ApiProperty({ description: "Its id in GitHub" })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: "uri" })
  url!: string;

  @ApiProperty()
  private!: boolean;

  @ApiProperty()
  fork!: boolean;

  @ApiProperty({ type: String, format: "date-time", nullable: true })
  pushedAt!: string | null;

  @ApiProperty()
  active!: boolean;
}
