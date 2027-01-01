export interface IRepositoryViewModelProps {
  id: number;
  name: string;
  url: string;
  private: boolean;
  fork: boolean;
  pushedAt: Date | null;
  active: boolean;
}

/** A repository of the installation, and whether it is activated. */
export class RepositoryViewModel {
  readonly id: number;
  readonly name: string;
  readonly url: string;
  readonly private: boolean;
  readonly fork: boolean;
  readonly pushedAt: Date | null;
  readonly active: boolean;

  constructor(props: IRepositoryViewModelProps) {
    this.id = props.id;
    this.name = props.name;
    this.url = props.url;
    this.private = props.private;
    this.fork = props.fork;
    this.pushedAt = props.pushedAt;
    this.active = props.active;
  }
}
