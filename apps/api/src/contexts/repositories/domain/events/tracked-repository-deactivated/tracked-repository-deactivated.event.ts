import { DomainEvent } from "@jsisques/ddd-kit/domain";
import type { ITrackedRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/tracked-repository/tracked-repository.primitives";

export class TrackedRepositoryDeactivatedEvent extends DomainEvent<ITrackedRepositoryPrimitives> {
  static readonly EVENT_NAME = "TRACKED_REPOSITORY_DEACTIVATED";
}
