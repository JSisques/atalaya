/** A new title that the worker may not have read yet. */
export interface IBoardIssueRename {
  issueId: string;
  title: string;
  /** What the worker or the creation says: while it says so, the rename wins. */
  fromTitle: string;
  renamedAt: Date;
}
