import { describe, expect, it } from "vitest";
import type { IProjectRelease } from "@/contexts/projects/domain/interfaces/project-release/project-release.interface";
import type { IProjectTag } from "@/contexts/projects/domain/interfaces/project-tag/project-tag.interface";
import { ProjectViewModel } from "./project.view-model";

const url = "https://github.example/acme/app";
const on = (day: number) => new Date(Date.UTC(2026, 0, day));
const release = (
  tag: string,
  day: number,
  prerelease = false,
): IProjectRelease => ({
  repositoryId: "1",
  tag,
  name: null,
  prerelease,
  url: `${url}/releases/tag/${tag}`,
  publishedAt: on(day),
});
const tag = (name: string, day: number): IProjectTag => ({
  repositoryId: "1",
  name,
  taggedAt: on(day),
});
const project = (releases: IProjectRelease[], tags: IProjectTag[] = []) =>
  new ProjectViewModel({ id: "1", name: "app", url, releases, tags });

describe("ProjectViewModel", () => {
  it("has each field of the project, its releases and its tags", () => {
    const found = project([release("v1", 1)], [tag("a/b #1", 2)]);

    expect({ ...found }).toEqual({
      id: "1",
      name: "app",
      url,
      releases: [
        {
          tag: "v1",
          name: null,
          prerelease: false,
          url: `${url}/releases/tag/v1`,
          publishedAt: on(1),
        },
      ],
      tags: [
        {
          name: "a/b #1",
          url: `${url}/releases/tag/a%2Fb%20%231`,
          taggedAt: on(2),
        },
      ],
    });
  });

  it("orders newest first, and on equal dates the higher name first", () => {
    const names = ["v1", "v1.9.0", "v2.0.0", "v1.10.0", "v1.2.3"];
    const found = project(
      [release("old", 1), ...names.map((name) => release(name, 2))],
      [tag("old", 1), ...names.map((name) => tag(name, 2))],
    );

    const ordered = ["v2.0.0", "v1.10.0", "v1.9.0", "v1.2.3", "v1", "old"];
    expect(found.releases.map((item) => item.tag)).toEqual(ordered);
    expect(found.tags.map((item) => item.name)).toEqual(ordered);
  });

  it.each([
    ["v1.0.0", "v1.0.0-rc.1"],
    ["v1.0.0-rc.1", "v1.0.0"],
  ])("puts a version before its candidate of that date: %s, %s", (...names) => {
    const found = project(
      names.map((name) => release(name, 1)),
      names.map((name) => tag(name, 1)),
    );

    expect(found.releases[0]!.tag).toBe("v1.0.0");
    expect(found.tags[0]!.name).toBe("v1.0.0");
  });

  it("is on the newest full release, before a newer prerelease or tag", () => {
    const found = project(
      [release("v1", 1), release("v2", 2), release("v3-rc", 3, true)],
      [tag("v4", 4)],
    );

    expect(found.currentVersion).toEqual({
      tag: "v2",
      url: `${url}/releases/tag/v2`,
      date: on(2),
    });
  });

  it("is on the newest prerelease when there is no full release", () => {
    const found = project(
      [release("v1-rc", 1, true), release("v2-rc", 2, true)],
      [tag("v3", 3)],
    );

    expect(found.currentVersion).toMatchObject({ tag: "v2-rc", date: on(2) });
  });

  it("is on the newest tag when there is no release", () => {
    const found = project([], [tag("v1", 1), tag("v2", 2)]);

    expect(found.currentVersion).toEqual({
      tag: "v2",
      url: `${url}/releases/tag/v2`,
      date: on(2),
    });
  });

  it("is on no version with neither releases nor tags", () => {
    expect(project([]).currentVersion).toBeNull();
  });
});
