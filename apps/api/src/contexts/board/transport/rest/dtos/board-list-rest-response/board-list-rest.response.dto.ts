import { ApiProperty } from "@nestjs/swagger";
import { BoardItemRestResponseDto } from "@/contexts/board/transport/rest/dtos/board-item-rest-response/board-item-rest.response.dto";

export class BoardListRestResponseDto {
  @ApiProperty({ type: [BoardItemRestResponseDto] })
  items!: BoardItemRestResponseDto[];
}
