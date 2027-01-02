import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardRepositoryAmbiguousException } from "@/contexts/board/domain/exceptions/board-repository-ambiguous/board-repository-ambiguous.exception";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import { BoardRepositoryNotFoundException } from "@/contexts/board/domain/exceptions/board-repository-not-found/board-repository-not-found.exception";
import { GithubIssueUnconfirmedException } from "@/contexts/board/domain/exceptions/github-issue-unconfirmed/github-issue-unconfirmed.exception";
import { BoardItemCreateCommand } from "./board-item-create.command";
import { BoardItemCreateHandler } from "./board-item-create.handler";
import type { IBoardItemCreateInput } from "./board-item-create.input";

const now = new Date("2026-03-20T12:00:00.000Z");
const url = "https://github.example/acme/sample-app";
const created = {
  number: 7,
  title: "sample",
  url: `${url}/issues/7`,
  openedAt: now,
  statusId: "3",
  statusName: "Todo",
};

function setUp() {
  const catalog = {
    findAll: vi.fn().mockResolvedValue([
      { id: "42", name: "sample-app", url, active: true },
      { id: "43", name: "sample-docs", url, active: true },
      { id: "44", name: "old", url, active: false },
    ]),
  };
  const github = { create: vi.fn().mockResolvedValue(created) };
  const issues = { saveCreation: vi.fn(), saveRename: vi.fn() };
  const handler = new BoardItemCreateHandler(catalog, github as never, issues, {
    now: () => now,
  });
  return { handler, github, issues };
}
const command = (fields: Partial<IBoardItemCreateInput> = {}) =>
  new BoardItemCreateCommand({
    author: BoardAuthorEnum.APP,
    repositoryId: "42",
    type: BoardIssueTypeEnum.BUG,
    title: "sample",
    description: "",
    ...fields,
  });

describe("BoardItemCreateHandler", () => {
  it("creates the issue in GitHub and keeps it with the id of the worker", async () => {
    const { handler, github, issues } = setUp();

    await expect(
      handler.execute(
        command({ title: "  sample ", description: "  as typed\n" }),
      ),
    ).resolves.toEqual({
      id: "42/issue/7",
      project: "sample-app",
      number: 7,
    });

    expect(github.create).toHaveBeenCalledWith(
      url,
      {
        type: BoardIssueTypeEnum.BUG,
        title: "sample",
        description: "  as typed\n",
      },
      BoardAuthorEnum.APP,
    );
    expect(issues.saveCreation).toHaveBeenCalledWith({
      ...created,
      issueId: "42/issue/7",
      repositoryId: "42",
      createdAt: now,
    });
  });

  const byName = (repositoryName: string) =>
    command({ repositoryId: undefined, repositoryName });

  it("creates the issue in the repository of an approximate name", async () => {
    const { handler, github, issues } = setUp();

    await expect(handler.execute(byName("Sample App"))).resolves.toMatchObject({
      id: "42/issue/7",
    });

    expect(github.create.mock.calls[0]![0]).toBe(url);
    expect(issues.saveCreation).toHaveBeenCalledWith(
      expect.objectContaining({ repositoryId: "42" }),
    );
  });

  it("makes no issue for an ambiguous name, and says the candidates", async () => {
    const { handler, github } = setUp();

    await expect(handler.execute(byName("sample"))).rejects.toThrow(
      new BoardRepositoryAmbiguousException({
        name: "sample",
        candidates: ["sample-app", "sample-docs"],
      }),
    );
    expect(github.create).not.toHaveBeenCalled();
  });

  it("makes no issue for a name that no active repository has", async () => {
    const { handler, github } = setUp();

    await expect(handler.execute(byName("other"))).rejects.toThrow(
      BoardRepositoryNotFoundException,
    );
    expect(github.create).not.toHaveBeenCalled();
  });

  it("makes no issue in a repository that is not active", async () => {
    const { handler, github } = setUp();

    for (const repositoryId of ["1", "44"]) {
      await expect(handler.execute(command({ repositoryId }))).rejects.toThrow(
        BoardRepositoryNotFoundException,
      );
    }
    expect(github.create).not.toHaveBeenCalled();
  });

  it("does not confirm an issue that it could not store, nor quotes it", async () => {
    const { handler, issues } = setUp();
    issues.saveCreation.mockRejectedValue(new Error("values ('sample')"));

    const error = await handler.execute(command()).catch((thrown) => thrown);

    expect(error).toBeInstanceOf(GithubIssueUnconfirmedException);
    expect(inspect(error, { depth: 10 })).not.toContain("sample'");
  });

  it.each([
    { title: " " },
    { title: "a".repeat(257) },
    { title: "a\0b" },
    { description: "a".repeat(65_537) },
    { repositoryId: " " },
    { repositoryId: undefined },
    { repositoryId: undefined, repositoryName: " " },
    { repositoryName: "sample-app" },
    { type: "task" as BoardIssueTypeEnum },
  ])("rejects %o", (fields) => {
    expect(() => command(fields)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });

  it("takes the longest title and description", () => {
    expect(() =>
      command({
        title: ` ${"a".repeat(256)} `,
        description: "a".repeat(65_536),
      }),
    ).not.toThrow();
  });
});
