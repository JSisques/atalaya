import { z } from "zod";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";

/** The shape of the body; the command owns the rules of each value. */
export const boardItemMoveRestRequestSchema = z.object({
  id: z.string(),
  column: z.enum(BoardColumnEnum),
});
