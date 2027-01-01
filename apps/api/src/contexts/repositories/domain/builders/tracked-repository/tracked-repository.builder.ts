import { Builder, type DateValueObject } from "@jsisques/ddd-kit/domain";
import type { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";

/** Builds new and stored repositories. */
export class TrackedRepositoryBuilder extends Builder<TrackedRepositoryAggregate> {
  private id?: TrackedRepositoryIdValueObject;
  private externalId?: TrackedRepositoryExternalIdValueObject;
  private active?: TrackedRepositoryActiveValueObject;
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: TrackedRepositoryIdValueObject): this {
    this.id = id;
    return this;
  }

  withExternalId(externalId: TrackedRepositoryExternalIdValueObject): this {
    this.externalId = externalId;
    return this;
  }

  withActive(active: TrackedRepositoryActiveValueObject): this {
    this.active = active;
    return this;
  }

  withCreatedAt(createdAt: DateValueObject): this {
    this.createdAt = createdAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): TrackedRepositoryAggregate {
    this.validate();
    return new TrackedRepositoryAggregate({
      id: this.id ?? TrackedRepositoryIdValueObject.generate(),
      externalId: this.externalId!,
      active: this.active!,
      createdAt: this.createdAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
      externalId: this.externalId,
      active: this.active,
      createdAt: this.createdAt,
    };
  }
}
