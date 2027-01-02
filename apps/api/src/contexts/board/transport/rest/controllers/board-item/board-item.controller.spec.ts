import { describe, expect, it, vi } from "vitest";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { BoardItemFindAllQuery } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.query";
import { BoardItemRestMapper } from "@/contexts/board/transport/rest/mappers/board-item-rest/board-item-rest.mapper";
import { BoardItemController } from "./board-item.controller";

describe("BoardItemController", () => {
  it("asks for the board", async () => {
    const ask = vi.fn().mockResolvedValue(new PaginatedResult([], 0, 1, 0));
    const controller = new BoardItemController(
      { ask } as unknown as IQueryBus,
      new BoardItemRestMapper(),
    );

    await expect(controller.find()).resolves.toEqual({ items: [] });

    expect(ask.mock.calls[0]![0]).toBeInstanceOf(BoardItemFindAllQuery);
  });
});
