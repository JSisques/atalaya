import { AggregateRoot, type DateValueObject } from "@jsisques/ddd-kit/domain";
import type { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import type { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import type { ITrackedRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/tracked-repository/tracked-repository.primitives";
import { TrackedRepositoryActivatedEvent } from "@/contexts/repositories/domain/events/tracked-repository-activated/tracked-repository-activated.event";
import { TrackedRepositoryDeactivatedEvent } from "@/contexts/repositories/domain/events/tracked-repository-deactivated/tracked-repository-deactivated.event";

export interface ITrackedRepositoryProps {
  id: TrackedRepositoryIdValueObject;
  externalId: TrackedRepositoryExternalIdValueObject;
  active: TrackedRepositoryActiveValueObject;
  createdAt: DateValueObject;
  version?: number;
}

export class TrackedRepositoryAggregate extends AggregateRoot<TrackedRepositoryIdValueObject> {
  private _active: TrackedRepositoryActiveValueObject;
  readonly externalId: TrackedRepositoryExternalIdValueObject;
  readonly createdAt: DateValueObject;

  /** Only `TrackedRepositoryBuilder` calls it. */
  constructor(props: ITrackedRepositoryProps) {
    super(props.id, props.version);
    this.externalId = props.externalId;
    this._active = props.active;
    this.createdAt = props.createdAt;
  }

  get active(): TrackedRepositoryActiveValueObject {
    return this._active;
  }

  /** Records nothing when it is already active. */
  activate(): void {
    if (this._active.value) return;
    this._active = new TrackedRepositoryActiveValueObject(true);
    this.record(TrackedRepositoryActivatedEvent, this.toPrimitives());
  }

  /** Records nothing when it is already inactive. */
  deactivate(): void {
    if (!this._active.value) return;
    this._active = new TrackedRepositoryActiveValueObject(false);
    this.record(TrackedRepositoryDeactivatedEvent, this.toPrimitives());
  }

  toPrimitives(): ITrackedRepositoryPrimitives {
    return {
      id: this.id.value,
      externalId: this.externalId.value,
      active: this.active.value,
      createdAt: this.createdAt.toPrimitives(),
    };
  }
}
