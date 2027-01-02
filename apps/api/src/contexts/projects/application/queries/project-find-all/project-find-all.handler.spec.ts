import { describe, expect, it, vi } from "vitest";
import { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import { ProjectFindAllHandler } from "./project-find-all.handler";

const repository = (id: string, name: string, active = true) => ({
  id,
  name,
  url: `https://github.example/acme/${name}`,
  active,
});
const release = (repositoryId: string, tag: string) => ({
  repositoryId,
  tag,
  name: null,
  prerelease: false,
  url: `https://github.example/acme/app/releases/tag/${tag}`,
  publishedAt: new Date(0),
});
const tag = (repositoryId: string, name: string) => ({
  repositoryId,
  name,
  taggedAt: new Date(0),
});

describe("ProjectFindAllHandler", () => {
  it("gives every active repository by name, each one with its releases and tags", async () => {
    const handler = new ProjectFindAllHandler(
      {
        findReleases: vi
          .fn()
          .mockResolvedValue([release("2", "v1"), release("3", "v9")]),
        findTags: vi.fn().mockResolvedValue([tag("2", "v1"), tag("1", "v2")]),
      },
      {
        findAll: vi
          .fn()
          .mockResolvedValue([
            repository("2", "web"),
            repository("3", "old", false),
            repository("4", "empty"),
            repository("1", "api"),
          ]),
      },
    );

    const result = await handler.execute();

    expect(result).toMatchObject({ total: 3, page: 1, pageSize: 3 });
    expect(result.items[0]).toBeInstanceOf(ProjectViewModel);
    expect(
      result.items.map(({ id, name, releases, tags }) => [
        id,
        name,
        releases.map((item) => item.tag),
        tags.map((item) => item.name),
      ]),
    ).toEqual([
      ["1", "api", [], ["v2"]],
      ["4", "empty", [], []],
      ["2", "web", ["v1"], ["v1"]],
    ]);
  });
});
