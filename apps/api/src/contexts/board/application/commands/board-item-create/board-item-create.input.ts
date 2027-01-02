import type { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import type { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";

/** Exactly one of the id and the name of the repository. */
export interface IBoardItemCreateInput {
  author: BoardAuthorEnum;
  repositoryId?: string;
  /** It can be approximate. */
  repositoryName?: string;
  type: BoardIssueTypeEnum;
  title: string;
  description: string;
}
