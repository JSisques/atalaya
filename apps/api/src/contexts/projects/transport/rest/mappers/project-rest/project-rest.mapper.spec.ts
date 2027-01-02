import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import { ProjectRestMapper } from "./project-rest.mapper";

const url = "https://github.example/acme/app";
const release = {
  tag: "v1",
  name: "One",
  prerelease: false,
  url: `${url}/releases/tag/v1`,
};
const found = (releases: object[]) =>
  Object.assign(
    new ProjectViewModel({
      id: "1",
      name: "app",
      url,
      releases: releases as never,
      tags: [],
    }),
    { secret: "secret" },
  );

describe("ProjectRestMapper", () => {
  it("writes each field of the projects, with ISO dates", () => {
    const withAll = new ProjectViewModel({
      id: "1",
      name: "app",
      url,
      releases: [
        {
          ...release,
          repositoryId: "9",
          publishedAt: new Date(0),
        },
      ],
      tags: [{ repositoryId: "9", name: "v1", taggedAt: new Date(1) }],
    });
    const result = new PaginatedResult([withAll, found([])], 2, 1, 2);

    expect(new ProjectRestMapper().toListResponse(result)).toStrictEqual({
      items: [
        {
          id: "1",
          name: "app",
          url,
          currentVersion: {
            tag: "v1",
            url: release.url,
            date: "1970-01-01T00:00:00.000Z",
          },
          releases: [{ ...release, publishedAt: "1970-01-01T00:00:00.000Z" }],
          tags: [
            {
              name: "v1",
              url: release.url,
              taggedAt: "1970-01-01T00:00:00.001Z",
            },
          ],
        },
        {
          id: "1",
          name: "app",
          url,
          currentVersion: null,
          releases: [],
          tags: [],
        },
      ],
    });
  });
});
