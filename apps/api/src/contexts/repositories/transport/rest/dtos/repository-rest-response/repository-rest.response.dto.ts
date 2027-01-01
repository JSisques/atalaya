import { ApiProperty } from "@nestjs/swagger";

export class RepositoryRestResponseDto {
  @ApiProperty({ type: "integer", description: "Its id in GitHub" })
  id!: number;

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
