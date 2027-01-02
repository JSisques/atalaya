import { z } from "zod";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";

/** The shape of the input; the command owns the other rules of each value. */
export const boardItemCreateSchema = z.strictObject({
  repositoryName: z
    .string()
    .describe(
      "The name of the repository, without the owner. It can be approximate: if it can be several, the error gives their names and nothing is created",
    ),
  type: z
    .enum(BoardIssueTypeEnum)
    .describe("It gives the label: enhancement to a feature, bug to a bug"),
  title: z.string(),
  description: z.string().optional().describe("In Markdown"),
});
