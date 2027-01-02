import { z } from "zod";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";

/** The shape of the body; the command owns the rules of each value. */
export const boardItemCreateRestRequestSchema = z.object({
  repositoryId: z.string(),
  type: z.enum(BoardIssueTypeEnum),
  title: z.string(),
  description: z.string(),
});
