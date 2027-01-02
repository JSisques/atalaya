import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IBoardRepositoryNotFoundProps {
  repositoryId: string;
}

export class BoardRepositoryNotFoundException extends DomainException {
  constructor(props: IBoardRepositoryNotFoundProps) {
    super(
      "BOARD_REPOSITORY_NOT_FOUND",
      `There is no active repository ${props.repositoryId}`,
    );
  }
}
