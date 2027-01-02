import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import type { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import type { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";

export interface IBoardItemViewModelProps {
  id: string;
  type: BoardItemTypeEnum;
  /** The name of its repository. */
  project: string;
  number: number;
  title: string;
  url: string;
  column: BoardColumnEnum;
  status: string | null;
  closeReason: BoardCloseReasonEnum | null;
  draft: boolean;
  pullRequests: {
    project: string;
    number: number;
    title: string;
    url: string;
    state: BoardPullRequestStateEnum;
  }[];
}

/** A card of the board. */
export class BoardItemViewModel {
  readonly id: string;
  readonly type: BoardItemTypeEnum;
  readonly project: string;
  readonly number: number;
  readonly title: string;
  readonly url: string;
  readonly column: BoardColumnEnum;
  readonly status: string | null;
  readonly closeReason: BoardCloseReasonEnum | null;
  readonly draft: boolean;
  readonly pullRequests: IBoardItemViewModelProps["pullRequests"];

  /** The column of the card of an issue: a closed one is done. */
  static columnOfIssue(
    issue: Pick<IBoardIssue, "closedAt" | "statusColumn">,
  ): BoardColumnEnum {
    return issue.closedAt ? BoardColumnEnum.DONE : issue.statusColumn;
  }

  /** A closed issue leaves the board when it closed before `doneSince`. */
  static isOnBoard(
    issue: Pick<IBoardIssue, "closedAt">,
    doneSince: Date,
  ): boolean {
    return !issue.closedAt || issue.closedAt >= doneSince;
  }

  /** The name of the repository of a url of GitHub: `/{owner}/{name}/...`. */
  static projectOf(url: string): string {
    return new URL(url).pathname.split("/")[2]!;
  }

  constructor(props: IBoardItemViewModelProps) {
    this.id = props.id;
    this.type = props.type;
    this.project = props.project;
    this.number = props.number;
    this.title = props.title;
    this.url = props.url;
    this.column = props.column;
    this.status = props.status;
    this.closeReason = props.closeReason;
    this.draft = props.draft;
    this.pullRequests = props.pullRequests;
  }

  /** Closed without the work: the board hides it by default. */
  get isNotPlanned(): boolean {
    return (
      this.closeReason === BoardCloseReasonEnum.NOT_PLANNED ||
      this.closeReason === BoardCloseReasonEnum.DUPLICATE
    );
  }
}
