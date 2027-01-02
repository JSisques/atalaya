import { z } from "zod";

/** The shape of the body; the command owns the rules of each value. */
export const boardItemEditRestRequestSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
});
