export interface ITrackedRepositoryViewModelProps {
  id: number;
  active: boolean;
  createdAt: Date;
  version: number;
}

export class TrackedRepositoryViewModel {
  readonly id: number;
  readonly active: boolean;
  readonly createdAt: Date;
  readonly version: number;

  constructor(props: ITrackedRepositoryViewModelProps) {
    this.id = props.id;
    this.active = props.active;
    this.createdAt = props.createdAt;
    this.version = props.version;
  }
}
