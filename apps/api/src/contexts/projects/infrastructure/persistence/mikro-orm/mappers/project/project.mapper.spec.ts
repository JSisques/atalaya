import { describe, expect, it } from "vitest";
import { ProjectMapper } from "./project.mapper";

const common = { id: "1/release/2", repositoryId: "1" };
const release = {
  ...common,
  tag: "v1",
  name: "One",
  prerelease: true,
  url: "https://github.example/acme/app/releases/tag/v1",
  publishedAt: new Date(1),
};

describe("ProjectMapper", () => {
  const mapper = new ProjectMapper();

  it("reads each field of a release, with or without a name", () => {
    const { id, ...read } = release;

    expect(mapper.toRelease({ id, ...read })).toEqual(read);
    expect(mapper.toRelease({ ...release, name: null }).name).toBeNull();
  });

  it("reads each field of a tag", () => {
    expect(
      mapper.toTag({
        ...common,
        name: "v1",
        taggedAt: new Date(2),
      }),
    ).toEqual({ repositoryId: "1", name: "v1", taggedAt: new Date(2) });
  });
});
