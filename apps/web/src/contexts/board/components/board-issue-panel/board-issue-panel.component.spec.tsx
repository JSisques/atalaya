import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardIssuePanel } from "./board-issue-panel.component";

const item = {
  id: "1",
  type: "issue" as const,
  project: "api",
  number: 14,
  title: "Add Badge",
  url: "https://github.example/acme/api/issues/14",
  column: "in-progress" as const,
  status: null,
  closeReason: null,
  draft: false,
  pullRequests: [],
};

describe("BoardIssuePanel", () => {
  it.each(["button", "Escape"])(
    "is a panel that does not block the page, closed with %s",
    async (way) => {
      const onClose = vi.fn();
      const outside = vi.fn();
      render(
        <TestProviders dependencies={fakeBoardClient()}>
          <button onClick={outside}>Outside</button>
          <BoardIssuePanel
            item={item}
            onMove={() => {}}
            onClose={onClose}
            finalFocus={() => null}
          />
        </TestProviders>,
      );
      const user = userEvent.setup();
      expect(screen.getByRole("dialog", { name: "Add Badge" })).toBeDefined();

      await user.click(screen.getByRole("button", { name: "Outside" }));
      expect(outside).toHaveBeenCalledOnce();
      expect(onClose).not.toHaveBeenCalled();
      if (way === "button") {
        await user.click(screen.getByRole("button", { name: "Close panel" }));
      } else {
        await user.keyboard("{Escape}");
      }

      expect(onClose).toHaveBeenCalledOnce();
    },
  );
});
