import { ApiProperty } from "@nestjs/swagger";
import { RepositoryRestResponseDto } from "@/contexts/repositories/transport/rest/dtos/repository-rest-response/repository-rest.response.dto";

export class RepositoryListRestResponseDto {
  @ApiProperty({ type: [RepositoryRestResponseDto] })
  items!: RepositoryRestResponseDto[];
}
