import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardItemCommentCommand } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.command";
import { BoardItemCreateCommand } from "@/contexts/board/application/commands/board-item-create/board-item-create.command";
import { BoardItemEditCommand } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.command";
import { BoardIssueDetailFindByIdQuery } from "@/contexts/board/application/queries/board-issue-detail-find-by-id/board-issue-detail-find-by-id.query";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import { BoardIssueRestMapper } from "@/contexts/board/transport/rest/mappers/board-issue-rest/board-issue-rest.mapper";
import { BoardIssueController } from "./board-issue.controller";

function setUp(found: unknown[] = []) {
  const dispatch = vi
    .fn()
    .mockResolvedValue({ id: "1", project: "sample-app", number: 2 });
  const ask = vi
    .fn()
    .mockResolvedValue(new PaginatedResult(found, found.length, 1, 1));
  const controller = new BoardIssueController(
    { dispatch } as unknown as ICommandBus,
    { ask } as unknown as IQueryBus,
    new BoardIssueRestMapper(),
  );
  return { controller, dispatch, ask };
}

describe("BoardIssueController", () => {
  it("creates an issue, and answers its card", async () => {
    const { controller, dispatch } = setUp();

    await expect(
      controller.create({
        repositoryId: "42",
        type: BoardIssueTypeEnum.FEATURE,
        title: "sample",
        description: "",
      }),
    ).resolves.toEqual({ id: "1", project: "sample-app", number: 2 });

    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(BoardItemCreateCommand);
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      author: { value: BoardAuthorEnum.OWNER },
    });
  });

  it("edits and comments", async () => {
    const { controller, dispatch } = setUp();

    await controller.edit({ id: "1", title: "a" });
    await controller.comment({ id: "1", body: "b" });

    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(BoardItemEditCommand);
    expect(dispatch.mock.calls[1]![0]).toBeInstanceOf(BoardItemCommentCommand);
    for (const [sent] of dispatch.mock.calls) {
      expect(sent).toMatchObject({ author: { value: BoardAuthorEnum.OWNER } });
    }
  });

  it("asks for the detail", async () => {
    const detail = {
      id: "1",
      title: "sample",
      description: "",
      author: null,
      comments: [],
      commentCount: 0,
    };
    const { controller, ask } = setUp([detail]);

    await expect(controller.detail({ id: "1" })).resolves.toEqual(detail);

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(BoardIssueDetailFindByIdQuery);
  });

  it("does not find the detail of what is not on the board", async () => {
    const { controller } = setUp();

    await expect(controller.detail({ id: "1" })).rejects.toThrow(
      BoardItemNotFoundException,
    );
  });
});
