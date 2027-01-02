export class BoardColumnCountMcpResponseDto {
  project!: string;
  backlog!: number;
  "in-progress"!: number;
  "in-review"!: number;
  done!: number;
}
