import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { BoardItemMoveCommand } from "@/contexts/board/application/commands/board-item-move/board-item-move.command";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemFindAllQuery } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.query";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";
import { BoardItemController } from "./board-item.controller";

describe("BoardItemController", () => {
  it("asks for the board", async () => {
    const ask = vi.fn().mockResolvedValue(new PaginatedResult([], 0, 1, 0));
    const controller = new BoardItemController(
      {} as ICommandBus,
      { ask } as unknown as IQueryBus,
      new BoardItemRestMapper(),
    );

    await expect(controller.find()).resolves.toEqual({ items: [] });

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(BoardItemFindAllQuery);
  });

  it("moves a card", async () => {
    const dispatch = vi.fn();
    const controller = new BoardItemController(
      { dispatch } as unknown as ICommandBus,
      {} as IQueryBus,
      new BoardItemRestMapper(),
    );

    await controller.move({ id: "1", column: BoardColumnEnum.DONE });

    expect(dispatch.mock.calls[0]![0]).toBeInstanceOf(BoardItemMoveCommand);
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      author: { value: BoardAuthorEnum.OWNER },
      itemId: { value: "1" },
      column: { value: "done" },
    });
  });
});
