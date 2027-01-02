import { z } from "zod";

/** The filters of the board, with the same defaults as in the web app. */
export const boardItemFindAllSchema = z.strictObject({
  text: z
    .string()
    .optional()
    .describe(
      "Only the cards with this text in their title, project or #number, in any case",
    ),
  project: z
    .string()
    .optional()
    .describe(
      "Only the cards of this project: the exact name of its repository, without the owner",
    ),
  notPlanned: z
    .boolean()
    .optional()
    .describe(
      "True to include the issues closed as not planned or as duplicates, which are left out by default",
    ),
});
