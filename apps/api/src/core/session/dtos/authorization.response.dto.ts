import { ApiProperty } from "@nestjs/swagger";

export class AuthorizationResponseDto {
  @ApiProperty({ description: "The page of GitHub to send the user to" })
  url!: string;
}
