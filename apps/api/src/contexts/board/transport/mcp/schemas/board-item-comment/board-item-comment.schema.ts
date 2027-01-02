import { z } from "zod";

/** The shape of the input; the command owns the other rules of each value. */
export const boardItemCommentSchema = z.strictObject({
  id: z
    .string()
    .describe("The id of the issue, as board-item-find-issues gives it"),
  body: z.string().describe("In Markdown"),
});
