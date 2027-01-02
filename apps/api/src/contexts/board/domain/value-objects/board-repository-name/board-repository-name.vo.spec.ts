import { describe, expect, it } from "vitest";
import { BoardRepositoryAmbiguousException } from "@/contexts/board/domain/exceptions/board-repository-ambiguous/board-repository-ambiguous.exception";
import { BoardRepositoryNotFoundException } from "@/contexts/board/domain/exceptions/board-repository-not-found/board-repository-not-found.exception";
import { BoardRepositoryNameValueObject } from "./board-repository-name.vo";

const repositories = [
  "atalaya",
  "ddd-kit",
  "ddd-kit-docs",
  "nestjs-kit",
  "foo-bar",
  "foobar",
  "scaffold-docs",
].map((name) => ({
  id: name,
  name,
  url: `https://github.example/acme/${name}`,
  active: true,
}));
repositories.push({
  id: "scaffold",
  name: "scaffold",
  url: "https://github.example/acme/scaffold",
  active: false,
});
const resolve = (name: string) =>
  new BoardRepositoryNameValueObject(name).findIn(repositories).name;

describe("BoardRepositoryNameValueObject", () => {
  it.each([
    ["atalaya", "atalaya"],
    [" Atalaya ", "atalaya"],
    ["atal", "atalaya"],
    // The same name wins over the ones that only have it.
    ["ddd-kit", "ddd-kit"],
    ["DDD kit", "ddd-kit"],
    ["dddkit", "ddd-kit"],
    ["nest kit", "nestjs-kit"],
    ["ddd docs", "ddd-kit-docs"],
    ["foo-bar", "foo-bar"],
    ["FooBar", "foobar"],
    // An inactive one that only has the words does not count.
    ["scaf", "scaffold-docs"],
  ])("resolves %j to %s", (name, found) => {
    expect(resolve(name)).toBe(found);
  });

  it.each([
    ["kit", ["ddd-kit", "ddd-kit-docs", "nestjs-kit"]],
    ["foo bar", ["foo-bar", "foobar"]],
  ])("gives the candidates of %j", (name, candidates) => {
    expect(() => resolve(name)).toThrow(
      new BoardRepositoryAmbiguousException({ name, candidates }),
    );
  });

  // The last one is there, but it is not active.
  it.each(["other", "atalaya web", "-", "Scaffold"])(
    "does not find %j",
    (name) => {
      expect(() => resolve(name)).toThrow(BoardRepositoryNotFoundException);
    },
  );
});
