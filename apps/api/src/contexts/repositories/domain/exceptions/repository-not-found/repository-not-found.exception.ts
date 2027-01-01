import { DomainException } from "@jsisques/ddd-kit/domain";

export interface IRepositoryNotFoundProps {
  id: string;
}

export class RepositoryNotFoundException extends DomainException {
  constructor(props: IRepositoryNotFoundProps) {
    super(
      "REPOSITORY_NOT_FOUND",
      `The installation has no repository ${props.id}`,
    );
  }
}
