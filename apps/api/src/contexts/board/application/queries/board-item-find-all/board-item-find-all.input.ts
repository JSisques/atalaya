/** The filters of the web app. Without any, the board gives all its items. */
export interface IBoardItemFindAllInput {
  /** In the title, the project or `#number`, in any case. */
  text?: string;
  /** The whole name of the project. */
  project?: string;
  /** False leaves out the issues closed as not planned or as duplicates. */
  notPlanned?: boolean;
}
