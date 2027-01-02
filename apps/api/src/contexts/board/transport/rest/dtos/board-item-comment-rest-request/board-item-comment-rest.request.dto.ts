import { z } from "zod";

/** The shape of the body; the command owns the rules of each value. */
export const boardItemCommentRestRequestSchema = z.object({
  id: z.string(),
  body: z.string(),
});
