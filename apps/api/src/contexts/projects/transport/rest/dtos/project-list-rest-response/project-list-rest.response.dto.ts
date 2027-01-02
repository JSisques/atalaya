import { ApiProperty } from "@nestjs/swagger";
import { ProjectRestResponseDto } from "@/contexts/projects/transport/rest/dtos/project-rest-response/project-rest.response.dto";

export class ProjectListRestResponseDto {
  @ApiProperty({ type: [ProjectRestResponseDto] })
  items!: ProjectRestResponseDto[];
}
