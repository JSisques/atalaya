import type { ILogger } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { IGithubHistoryPort } from "@/contexts/history/application/ports/github-history/github-history.port";
import type { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import type { TimelineAggregate } from "@/contexts/history/domain/aggregates/timeline/timeline.aggregate";
import { RepositoryImportBuilderFactory } from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import { TimelineBuilderFactory } from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import { GithubRateLimitedException } from "@/contexts/history/domain/exceptions/github-rate-limited/github-rate-limited.exception";
import { GithubUnavailableException } from "@/contexts/history/domain/exceptions/github-unavailable/github-unavailable.exception";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportAdvanceHandler } from "./repository-import-advance.handler";

const NOW = new Date("2026-01-02T00:00:00Z");

const fact = (id: string, kind: "reopened" | "ready-for-review") =>
  ({
    kind,
    details: {},
    subject: { repositoryId: "42", type: "issue", id },
    happenedAt: "2026-01-01T00:00:00Z",
    actor: null,
  }) satisfies IGithubFact;

describe("RepositoryImportAdvanceHandler", () => {
  const findNext = vi.fn();
  const findByExternalId = vi.fn();
  const saveImport = vi.fn<(saved: RepositoryImportAggregate) => void>();
  const findTimeline = vi.fn();
  const saveTimeline = vi.fn<(saved: TimelineAggregate) => void>();
  const readPage = vi.fn<IGithubHistoryPort["readPage"]>();
  const log = vi.fn<ILogger["log"]>();
  const handler = new RepositoryImportAdvanceHandler(
    {
      findNextPendingExternalId: findNext,
      findByExternalId,
      save: async (saved) => saveImport(saved),
      findById: vi.fn(),
      delete: vi.fn(),
    },
    {
      findById: findTimeline,
      save: async (saved) => saveTimeline(saved),
    },
    { readPage },
    new RepositoryImportBuilderFactory(),
    new TimelineBuilderFactory(),
    { now: () => NOW },
    { log },
  );
  const execute = () => handler.execute();
  const saved = () => saveImport.mock.calls[0]![0].toPrimitives();

  beforeEach(() => {
    vi.resetAllMocks();
    findNext.mockResolvedValue(new RepositoryImportExternalIdValueObject("42"));
    findByExternalId.mockResolvedValue(null);
    findTimeline.mockResolvedValue(null);
    readPage.mockResolvedValue({ facts: [], nextCursor: "next" });
  });

  it("does nothing when nothing is pending", async () => {
    findNext.mockResolvedValue(null);

    await expect(execute()).resolves.toEqual({ id: null });

    expect(findNext).toHaveBeenCalledWith(
      NOW,
      new Date("2026-01-01T23:00:00Z"),
    );
    expect(readPage).not.toHaveBeenCalled();
    expect(saveImport).not.toHaveBeenCalled();
  });

  it("starts an import with the first page of the first collection", async () => {
    await expect(execute()).resolves.toEqual({ id: expect.any(String) });

    expect(readPage).toHaveBeenCalledWith({
      repositoryId: "42",
      collection: "issues",
      cursor: null,
    });
    expect(saved()).toMatchObject({
      externalId: "42",
      collection: "issues",
      cursor: "next",
      createdAt: NOW.toISOString(),
    });
  });

  it("reads a completed import again from its first page", async () => {
    const completed = new RepositoryImportBuilderFactory()
      .create()
      .withExternalId(new RepositoryImportExternalIdValueObject("42"))
      .withCollection(new RepositoryImportCollectionValueObject("tags"))
      .withCreatedAt(new DateValueObject(new Date("2026-01-01T00:00:00Z")))
      .build();
    completed.advance(
      null,
      new DateValueObject(new Date("2026-01-01T22:00:00Z")),
    );
    findByExternalId.mockResolvedValue(completed);

    await execute();

    expect(readPage).toHaveBeenCalledWith({
      repositoryId: "42",
      collection: "issues",
      cursor: null,
    });
    expect(saved()).toMatchObject({
      collection: "issues",
      cursor: "next",
      completedAt: null,
    });
  });

  it("saves the import, and then each timeline of the page once", async () => {
    readPage.mockResolvedValue({
      facts: [
        fact("1", "reopened"),
        fact("2", "reopened"),
        fact("1", "ready-for-review"),
      ],
      nextCursor: null,
    });

    await execute();

    expect(findTimeline).toHaveBeenCalledTimes(2);
    expect(
      saveTimeline.mock.calls.map(([timeline]) => [
        timeline.id.value,
        timeline.version,
      ]),
    ).toEqual([
      ["42/issue/1", 2],
      ["42/issue/2", 1],
    ]);
    expect(saveImport.mock.invocationCallOrder[0]).toBeLessThan(
      saveTimeline.mock.invocationCallOrder[0]!,
    );
  });

  it("postpones a rate limited import until GitHub takes requests again", async () => {
    const retryAt = new Date("2026-01-02T00:30:00Z");
    readPage.mockRejectedValue(new GithubRateLimitedException({ retryAt }));

    await expect(execute()).resolves.toEqual({ id: expect.any(String) });

    expect(saved()).toMatchObject({
      cursor: null,
      postponedUntil: retryAt.toISOString(),
    });
    expect(saveTimeline).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("postpones ten minutes and logs another failure of GitHub", async () => {
    const error = new GithubUnavailableException({ cause: new Error("down") });
    readPage.mockRejectedValue(error);

    await expect(execute()).resolves.toEqual({ id: expect.any(String) });

    expect(saved()).toMatchObject({
      cursor: null,
      postponedUntil: "2026-01-02T00:10:00.000Z",
    });
    expect(log).toHaveBeenCalledWith("warn", expect.any(String), {
      repositoryId: "42",
      error,
    });
  });

  it("propagates any other error and saves nothing", async () => {
    readPage.mockRejectedValue(new Error("bug"));

    await expect(execute()).rejects.toThrow("bug");

    expect(saveImport).not.toHaveBeenCalled();
  });
});
