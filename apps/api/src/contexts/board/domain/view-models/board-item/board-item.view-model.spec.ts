import { describe, expect, it } from "vitest";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardItemViewModel } from "./board-item.view-model";

describe("BoardItemViewModel", () => {
  it("has the data of the card", () => {
    const props = {
      id: "1",
      type: BoardItemTypeEnum.ISSUE,
      project: "sample-app",
      number: 1,
      title: "Sample",
      url: "https://github.example/acme/sample-app/issues/1",
      column: BoardColumnEnum.BACKLOG,
      status: null,
      closeReason: null,
      draft: false,
      pullRequests: [],
    };

    expect({ ...new BoardItemViewModel(props) }).toEqual(props);
  });
});
