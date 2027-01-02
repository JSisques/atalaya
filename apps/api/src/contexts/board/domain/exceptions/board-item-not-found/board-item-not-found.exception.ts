import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IBoardItemNotFoundProps {
  id: string;
}

export class BoardItemNotFoundException extends DomainException {
  constructor(props: IBoardItemNotFoundProps) {
    super("BOARD_ITEM_NOT_FOUND", `The board has no issue ${props.id}`);
  }
}
