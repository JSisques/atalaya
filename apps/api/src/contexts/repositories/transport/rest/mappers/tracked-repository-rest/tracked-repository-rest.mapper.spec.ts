import { describe, expect, it } from "vitest";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { RepositoryViewModel } from "@/contexts/repositories/domain/view-models/repository/repository.view-model";
import { TrackedRepositoryRestMapper } from "./tracked-repository-rest.mapper";

const fields = {
  id: "42",
  name: "sample-app",
  url: "https://github.example/acme/sample-app",
  private: true,
  fork: false,
  active: false,
};

describe("TrackedRepositoryRestMapper", () => {
  const mapper = new TrackedRepositoryRestMapper();

  it.each([
    [new Date("2026-01-02T03:04:05.000Z"), "2026-01-02T03:04:05.000Z"],
    [null, null],
  ])("writes each field of the list, pushed at %s", (date, pushedAt) => {
    const found = Object.assign(
      new RepositoryViewModel({ ...fields, pushedAt: date }),
      { secret: "secret" },
    );

    expect(
      mapper.toListResponse(new PaginatedResult([found], 1, 1, 1)),
    ).toEqual({ items: [{ ...fields, pushedAt }] });
  });
});
