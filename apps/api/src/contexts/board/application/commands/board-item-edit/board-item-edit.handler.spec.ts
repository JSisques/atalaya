import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import { BoardItemEditCommand } from "./board-item-edit.command";
import { BoardItemEditHandler } from "./board-item-edit.handler";

const now = new Date("2026-03-20T12:00:00.000Z");
const issue = { workerTitle: "first", closedAt: null as Date | null };

function setUp(found = issue) {
  const github = { edit: vi.fn().mockResolvedValue({ title: "answered" }) };
  const moves = {
    findIssue: vi.fn(async (id: string) => (id === "1" ? found : null)),
    save: vi.fn(),
  };
  const issues = { saveCreation: vi.fn(), saveRename: vi.fn() };
  const handler = new BoardItemEditHandler(
    github as never,
    moves as never,
    issues,
    { now: () => now },
  );
  return { handler, github, issues };
}
const edit = (fields: { title?: string; description?: string }, id = "1") =>
  new BoardItemEditCommand({ author: BoardAuthorEnum.APP, id, ...fields });

describe("BoardItemEditHandler", () => {
  it("sends the new title, and keeps it over what the worker said", async () => {
    const { handler, github, issues } = setUp();

    await expect(handler.execute(edit({ title: " second " }))).resolves.toEqual(
      { id: "1" },
    );

    expect(github.edit).toHaveBeenCalledWith(
      issue,
      { title: "second" },
      BoardAuthorEnum.APP,
    );
    expect(issues.saveRename).toHaveBeenCalledWith({
      issueId: "1",
      title: "answered",
      fromTitle: "first",
      renamedAt: now,
    });
  });

  it("sends only an emptied description, and stores nothing", async () => {
    const { handler, github, issues } = setUp();

    await handler.execute(edit({ description: "" }));

    expect(github.edit).toHaveBeenCalledWith(
      issue,
      { description: "" },
      BoardAuthorEnum.APP,
    );
    expect(issues.saveRename).not.toHaveBeenCalled();
  });

  it.each([
    ["is not a stored issue", issue, "2"],
    [
      "closed over 14 days ago",
      { ...issue, closedAt: new Date(now.getTime() - 15 * 86_400_000) },
      "1",
    ],
  ])("fails with no call for what %s", async (_, found, id) => {
    const { handler, github } = setUp(found);

    await expect(handler.execute(edit({ title: "a" }, id))).rejects.toThrow(
      BoardItemNotFoundException,
    );
    expect(github.edit).not.toHaveBeenCalled();
  });

  it("says that the edit failed when the title is not stored, nor quotes it", async () => {
    const { handler, issues } = setUp();
    issues.saveRename.mockRejectedValue(new Error("values ('secret')"));

    const error = await handler
      .execute(edit({ title: "secret" }))
      .catch((thrown) => thrown);

    expect(error).toBeInstanceOf(GithubIssueFailedException);
    expect(inspect(error, { depth: 10 })).not.toContain("secret'");
  });

  it.each([
    {},
    { title: " " },
    { title: "a".repeat(257) },
    { description: "a".repeat(65_537) },
  ])("rejects %o", (fields) => {
    expect(() => edit(fields)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });

  it("rejects a blank id", () => {
    expect(() => edit({ title: "a" }, " ")).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });
});
