export interface IBoardIssueDetailViewModelProps {
  id: string;
  title: string;
  description: string;
  /** Null for a deleted account. */
  author: string | null;
  /** The last ones, oldest first. */
  comments: {
    id: string;
    author: string | null;
    body: string;
    createdAt: Date;
  }[];
  /** All of them, also the ones that are not in `comments`. */
  commentCount: number;
}

/** What the panel of a card shows, which is read from GitHub. */
export class BoardIssueDetailViewModel {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly author: string | null;
  readonly comments: IBoardIssueDetailViewModelProps["comments"];
  readonly commentCount: number;

  constructor(props: IBoardIssueDetailViewModelProps) {
    this.id = props.id;
    this.title = props.title;
    this.description = props.description;
    this.author = props.author;
    this.comments = props.comments;
    this.commentCount = props.commentCount;
  }
}
