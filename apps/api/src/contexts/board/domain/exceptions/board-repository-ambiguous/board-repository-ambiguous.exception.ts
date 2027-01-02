import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IBoardRepositoryAmbiguousProps {
  name: string;
  /** The names of the repositories that it can be. */
  candidates: string[];
}

export class BoardRepositoryAmbiguousException extends DomainException {
  constructor(props: IBoardRepositoryAmbiguousProps) {
    super(
      "BOARD_REPOSITORY_AMBIGUOUS",
      `${props.name} can be any of these repositories: ${props.candidates.join(", ")}`,
    );
  }
}
