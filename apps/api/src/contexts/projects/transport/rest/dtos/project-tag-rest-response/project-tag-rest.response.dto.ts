import { ApiProperty } from "@nestjs/swagger";

export class ProjectTagRestResponseDto {
  @ApiProperty()
  name!: string;

  @ApiProperty({ format: "uri" })
  url!: string;

  @ApiProperty({ format: "date-time" })
  taggedAt!: string;
}
