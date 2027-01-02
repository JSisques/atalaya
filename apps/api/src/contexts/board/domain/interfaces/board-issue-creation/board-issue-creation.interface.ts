/** An issue made from the board, which the worker may not have read yet. */
export interface IBoardIssueCreation {
  issueId: string;
  repositoryId: string;
  number: number;
  title: string;
  url: string;
  openedAt: Date;
  statusId: string | null;
  statusName: string | null;
  createdAt: Date;
}
