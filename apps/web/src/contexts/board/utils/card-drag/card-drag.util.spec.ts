import { describe, expect, it, vi } from "vitest";
import { cardDrag } from "./card-drag.util";

describe("cardDrag", () => {
  it("carries the id with a type of its own", () => {
    const setData = vi.fn();

    cardDrag({ setData } as unknown as DataTransfer).write("7");

    expect(setData).toHaveBeenCalledWith("application/x-atalaya-card", "7");
    const data = {
      types: ["application/x-atalaya-card"],
      getData: () => "7",
    } as unknown as DataTransfer;
    expect(cardDrag(data).isCard()).toBe(true);
    expect(cardDrag(data).read()).toBe("7");
  });

  it("does not take other dragged things for a card", () => {
    const data = { types: ["Files"] } as unknown as DataTransfer;

    expect(cardDrag(data).isCard()).toBe(false);
  });
});
