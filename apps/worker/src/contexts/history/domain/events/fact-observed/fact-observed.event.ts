import { DomainEvent } from "@jsisques/ddd-kit/domain";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import type { IFactObservedPrimitives } from "@/contexts/history/domain/primitives/fact-observed/fact-observed.primitives";

export class FactObservedEvent extends DomainEvent<
  IGithubFact & IFactObservedPrimitives
> {
  static readonly EVENT_NAME = "FACT_OBSERVED";
}
