import { ApiProperty } from "@nestjs/swagger";

export class ProjectReleaseRestResponseDto {
  @ApiProperty()
  tag!: string;

  @ApiProperty({ type: String, nullable: true })
  name!: string | null;

  @ApiProperty()
  prerelease!: boolean;

  @ApiProperty({ format: "uri" })
  url!: string;

  @ApiProperty({ format: "date-time" })
  publishedAt!: string;
}
