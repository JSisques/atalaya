import type { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";

export interface IBoardItemCreateInput {
  repositoryId: string;
  type: BoardIssueTypeEnum;
  title: string;
  description: string;
}
