import { describe, expect, it, vi } from "vitest";
import { RepositoryViewModel } from "@/contexts/repositories/domain/view-models/repository/repository.view-model";
import { TrackedRepositoryViewModel } from "@/contexts/repositories/domain/view-models/tracked-repository/tracked-repository.view-model";
import { RepositoryFindAllHandler } from "./repository-find-all.handler";

const seen = (id: string, pushedAt: string | null) => ({
  id,
  name: `sample-${id}`,
  url: `https://github.example/acme/sample-${id}`,
  private: false,
  fork: false,
  pushedAt,
});

describe("RepositoryFindAllHandler", () => {
  it("gives every repository of the installation, the active ones marked, newest push first", async () => {
    const installation = {
      findRepositories: vi
        .fn()
        .mockResolvedValue([
          seen("1", "2026-01-01T00:00:00Z"),
          seen("2", null),
          seen("3", "2026-03-01T00:00:00Z"),
        ]),
    };
    // 9 is active, but the installation no longer sees it.
    const tracked = {
      findById: vi.fn(),
      findByCriteria: vi.fn().mockResolvedValue({
        items: ["3", "9"].map(
          (id) =>
            new TrackedRepositoryViewModel({
              id: `01920000-0000-7000-8000-00000000000${id}`,
              externalId: id,
              active: true,
              createdAt: new Date(0),
              version: 1,
            }),
        ),
      }),
    };

    const result = await new RepositoryFindAllHandler(
      installation,
      tracked,
    ).execute();

    expect(result.items.map(({ id, active }) => [id, active])).toEqual([
      ["3", true],
      ["1", false],
      ["2", false],
    ]);
    expect(result).toMatchObject({ total: 3, page: 1, pageSize: 3 });
    expect(result.items[0]).toBeInstanceOf(RepositoryViewModel);
    expect({ ...result.items[0] }).toEqual({
      ...seen("3", null),
      pushedAt: new Date("2026-03-01T00:00:00Z"),
      active: true,
    });
    const [criteria] = tracked.findByCriteria.mock.calls[0]!;
    expect(criteria.filters).toEqual([
      { field: "active", operator: "eq", value: true },
    ]);
    expect(criteria.pagination).toBeNull();
  });
});
