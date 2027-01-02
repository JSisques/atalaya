/** The columns of the board, in their order. */
export function boardColumns() {
  return ["backlog", "in-progress", "in-review", "done"] as const;
}
