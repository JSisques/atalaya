import { z } from "zod";

/** The shape of the query; the query owns the rules of each value. */
export const boardIssueDetailFindByIdRestRequestSchema = z.object({
  id: z.string(),
});
