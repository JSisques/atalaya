import { z } from "zod";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";

/** The shape of the input; the command owns the other rules of each value. */
export const boardItemMoveSchema = z.strictObject({
  id: z
    .string()
    .describe("The id of the issue, as board-item-find-issues gives it"),
  column: z.enum(BoardColumnEnum),
});
