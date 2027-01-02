import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BoardIcon } from "./board-icon.component";

describe("BoardIcon", () => {
  it("is hidden from screen readers", () => {
    const { container } = render(<BoardIcon name="done" />);

    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
  });
});
