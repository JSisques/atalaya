import { z } from "zod";

/** The shape of the input; the command owns the other rules of each value. */
export const boardItemEditSchema = z.strictObject({
  id: z
    .string()
    .describe("The id of the issue, as board-item-find-issues gives it"),
  title: z.string().optional(),
  description: z
    .string()
    .regex(/\S/, "An AI cannot delete a description")
    .optional()
    .describe("In Markdown. It replaces the whole description"),
});
