import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryBuilder } from "./tracked-repository.builder";

export const TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN = Symbol(
  "TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN",
);

export type ITrackedRepositoryBuilderFactory =
  IBuilderFactory<TrackedRepositoryBuilder>;

export class TrackedRepositoryBuilderFactory implements ITrackedRepositoryBuilderFactory {
  create(): TrackedRepositoryBuilder {
    return new TrackedRepositoryBuilder();
  }
}
