import type { IEventStore, IStoredEvent } from "@jsisques/ddd-kit/domain";
import { EVENT_STORE } from "@jsisques/nestjs-kit/mikro-orm";
import { type EntityName, LockMode } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Inject, Injectable } from "@nestjs/common";
import type { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";
import type { ITimelineProjectionWriteRepository } from "@/contexts/history/domain/repositories/timeline-projection-write/timeline-projection-write.repository";
import {
  TIMELINE_WRITE_REPOSITORY_TOKEN,
  type ITimelineWriteRepository,
} from "@/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { CommitEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/commit/commit.entity";
import { IssueEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/issue/issue.entity";
import { PullRequestEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/pull-request/pull-request.entity";
import { ReleaseEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/release/release.entity";
import { TagEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/tag/tag.entity";
import { TimelineProjectionEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/timeline-projection/timeline-projection.entity";
import {
  TimelineMapper,
  type ITimelineRow,
} from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/timeline/timeline.mapper";

/** The table of each type of timeline. */
const ENTITIES: Record<ITimelineRow["type"], EntityName> = {
  issue: IssueEntity,
  "pull-request": PullRequestEntity,
  commit: CommitEntity,
  release: ReleaseEntity,
  tag: TagEntity,
};

@Injectable()
export class TimelineProjectionWriteMikroOrmRepository implements ITimelineProjectionWriteRepository {
  constructor(
    private readonly em: EntityManager,
    @Inject(EVENT_STORE) private readonly eventStore: IEventStore,
    @Inject(TIMELINE_WRITE_REPOSITORY_TOKEN)
    private readonly timelines: ITimelineWriteRepository,
    private readonly mapper: TimelineMapper,
  ) {}

  async catchUp(): Promise<void> {
    // As the kit opens its entity manager: in the transaction of the command.
    const em = this.em.fork({ keepTransactionContext: true });
    // The lock on the checkpoint makes two runs take turns.
    await em.upsert(
      TimelineProjectionEntity,
      { id: 1, position: 0 },
      { onConflictAction: "ignore" },
    );
    const { position } = await em.findOneOrFail(
      TimelineProjectionEntity,
      { id: 1 },
      { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true },
    );
    // Not TRUNCATE: the readers see the old rows until the commit.
    if (position === 0) {
      for (const entity of Object.values(ENTITIES)) {
        await em.nativeDelete(entity, {});
      }
    }

    const stored = await this.eventStore.readAll(position);
    const last = stored.at(-1);
    if (!last) return;
    const rows = await this.rowsOf(stored);
    for (const [type, entity] of Object.entries(ENTITIES)) {
      // It writes in batches.
      await em.upsertMany(
        entity,
        rows.filter((row) => row.type === type).map(({ row }) => row),
      );
    }
    await em.nativeUpdate(
      TimelineProjectionEntity,
      { id: 1 },
      { position: last.position },
    );
  }

  /** The rows of the timelines that have something new. */
  private async rowsOf(stored: IStoredEvent[]): Promise<ITimelineRow[]> {
    const byTimeline = new Map<string, FactObservedEvent[]>();
    for (const { event } of stored) {
      const found = byTimeline.get(event.aggregateId);
      if (found) found.push(event as FactObservedEvent);
      else byTimeline.set(event.aggregateId, [event as FactObservedEvent]);
    }

    const rows: ITimelineRow[] = [];
    for (const [id, events] of byTimeline) {
      // From its first event on, the whole timeline is here: no query.
      const facts =
        events[0]!.aggregateVersion === 1
          ? events.map(({ data }) => data)
          : (await this.timelines.findById(new TimelineIdValueObject(id)))!
              .facts;
      const row = this.mapper.toPersistence(facts);
      if (row) rows.push(row);
    }
    return rows;
  }
}
