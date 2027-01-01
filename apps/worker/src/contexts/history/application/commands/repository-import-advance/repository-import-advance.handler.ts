import type {
  IClock,
  ICommandHandler,
  ILogger,
} from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { IMPORT_FAILURE_DELAY_MS } from "@/contexts/history/application/constants/import-failure-delay-ms/import-failure-delay-ms.constants";
import { SYNC_INTERVAL_MS } from "@/contexts/history/application/constants/sync-interval-ms/sync-interval-ms.constants";
import {
  GITHUB_HISTORY_PORT_TOKEN,
  type IGithubHistoryPort,
  type IGithubHistoryPortResult,
} from "@/contexts/history/application/ports/github-history/github-history.port";
import type { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import {
  REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN,
  type IRepositoryImportBuilderFactory,
} from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import {
  TIMELINE_BUILDER_FACTORY_TOKEN,
  type ITimelineBuilderFactory,
} from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import { IMPORT_COLLECTIONS } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";
import { GithubAppNotConnectedException } from "@/contexts/history/domain/exceptions/github-app-not-connected/github-app-not-connected.exception";
import { GithubRateLimitedException } from "@/contexts/history/domain/exceptions/github-rate-limited/github-rate-limited.exception";
import { GithubUnavailableException } from "@/contexts/history/domain/exceptions/github-unavailable/github-unavailable.exception";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import {
  REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN,
  type IRepositoryImportWriteRepository,
} from "@/contexts/history/domain/repositories/repository-import-write/repository-import-write.repository";
import {
  TIMELINE_WRITE_REPOSITORY_TOKEN,
  type ITimelineWriteRepository,
} from "@/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import { RepositoryImportCursorValueObject } from "@/contexts/history/domain/value-objects/repository-import-cursor/repository-import-cursor.vo";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { RepositoryImportAdvanceCommand } from "./repository-import-advance.command";
import type { IRepositoryImportAdvanceResult } from "./repository-import-advance.result";

/** The facts and the cursor are stored together, so a cut loses nothing. */
@CommandHandler(RepositoryImportAdvanceCommand)
export class RepositoryImportAdvanceHandler implements ICommandHandler<RepositoryImportAdvanceCommand> {
  constructor(
    @Inject(REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN)
    private readonly imports: IRepositoryImportWriteRepository,
    @Inject(TIMELINE_WRITE_REPOSITORY_TOKEN)
    private readonly timelines: ITimelineWriteRepository,
    @Inject(GITHUB_HISTORY_PORT_TOKEN)
    private readonly github: IGithubHistoryPort,
    @Inject(REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN)
    private readonly importBuilder: IRepositoryImportBuilderFactory,
    @Inject(TIMELINE_BUILDER_FACTORY_TOKEN)
    private readonly timelineBuilder: ITimelineBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
    @Inject(LOGGER) private readonly logger: ILogger,
  ) {}

  async execute(): Promise<IRepositoryImportAdvanceResult> {
    const now = this.clock.now();
    const externalId = await this.imports.findNextPendingExternalId(
      now,
      new Date(now.getTime() - SYNC_INTERVAL_MS),
    );
    if (!externalId) return { id: null };
    const repositoryImport =
      (await this.imports.findByExternalId(externalId)) ??
      this.importBuilder
        .create()
        .withExternalId(externalId)
        .withCollection(
          new RepositoryImportCollectionValueObject(IMPORT_COLLECTIONS[0]),
        )
        .withCreatedAt(new DateValueObject(now))
        .build();
    // The sync is the import again.
    if (repositoryImport.completedAt) repositoryImport.restart();

    let page: IGithubHistoryPortResult;
    try {
      page = await this.github.readPage({
        repositoryId: externalId.value,
        collection: repositoryImport.collection.value,
        cursor: repositoryImport.cursor?.value ?? null,
      });
    } catch (error) {
      await this.postpone(repositoryImport, error, now);
      return { id: repositoryImport.id.value };
    }

    repositoryImport.advance(
      page.nextCursor === null
        ? null
        : new RepositoryImportCursorValueObject(page.nextCursor),
      new DateValueObject(now),
    );
    // Before the timelines: an append takes a global lock until the commit.
    await this.imports.save(repositoryImport);
    await this.observe(page.facts);
    return { id: repositoryImport.id.value };
  }

  /** Throws what is not a failure of GitHub. */
  private async postpone(
    repositoryImport: RepositoryImportAggregate,
    error: unknown,
    now: Date,
  ): Promise<void> {
    let until: Date;
    if (error instanceof GithubRateLimitedException) {
      until = error.retryAt;
    } else if (
      error instanceof GithubUnavailableException ||
      error instanceof GithubAppNotConnectedException
    ) {
      until = new Date(now.getTime() + IMPORT_FAILURE_DELAY_MS);
      this.logger.log("warn", "The history of a repository was not read", {
        repositoryId: repositoryImport.externalId.value,
        error,
      });
    } else {
      throw error;
    }
    repositoryImport.postpone(new DateValueObject(until));
    await this.imports.save(repositoryImport);
  }

  private async observe(facts: IGithubFact[]): Promise<void> {
    const byTimeline = new Map<string, IGithubFact[]>();
    for (const fact of facts) {
      const { value } = TimelineIdValueObject.of(fact.subject);
      byTimeline.set(value, [...(byTimeline.get(value) ?? []), fact]);
    }
    for (const [value, found] of byTimeline) {
      const id = new TimelineIdValueObject(value);
      const timeline =
        (await this.timelines.findById(id)) ??
        this.timelineBuilder.create().withId(id).build();
      for (const fact of found) timeline.observe(fact);
      await this.timelines.save(timeline);
    }
  }
}
