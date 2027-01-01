export interface ITrackedRepositoryViewModelProps {
  id: string;
  externalId: number;
  active: boolean;
  createdAt: Date;
  version: number;
}

export class TrackedRepositoryViewModel {
  readonly id: string;
  readonly externalId: number;
  readonly active: boolean;
  readonly createdAt: Date;
  readonly version: number;

  constructor(props: ITrackedRepositoryViewModelProps) {
    this.id = props.id;
    this.externalId = props.externalId;
    this.active = props.active;
    this.createdAt = props.createdAt;
    this.version = props.version;
  }
}
