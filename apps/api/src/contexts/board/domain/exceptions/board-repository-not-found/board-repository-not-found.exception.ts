import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IBoardRepositoryNotFoundProps {
  /** The id or the name that was asked for. */
  repository: string;
}

export class BoardRepositoryNotFoundException extends DomainException {
  constructor(props: IBoardRepositoryNotFoundProps) {
    super(
      "BOARD_REPOSITORY_NOT_FOUND",
      `There is no active repository ${props.repository}`,
    );
  }
}
