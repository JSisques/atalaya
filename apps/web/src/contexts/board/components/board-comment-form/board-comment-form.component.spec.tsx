import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardCommentForm } from "./board-comment-form.component";

const renderForm = (comment: (body: unknown) => Promise<unknown>) => {
  render(
    <TestProviders dependencies={fakeBoardClient({ comment })}>
      <BoardCommentForm id="1" />
    </TestProviders>,
  );
  return userEvent.setup();
};
const text = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "New comment" });
const submit = () => screen.getByRole("button", { name: "Comment" });

describe("BoardCommentForm", () => {
  it("sends the comment as typed, and empties the field", async () => {
    const comment = vi.fn(async () => {});
    const user = renderForm(comment);
    await user.type(text(), "  one{Enter}two ");

    await user.click(submit());

    await waitFor(() => expect(text().value).toBe(""));
    expect(comment).toHaveBeenCalledExactlyOnceWith({
      id: "1",
      body: "  one\ntwo ",
    });
  });

  it.each([
    ["   ", "This field is required"],
    ["a".repeat(65_537), "At most 65536 characters"],
  ])("refuses a wrong comment", async (value, message) => {
    const comment = vi.fn(async () => {});
    const user = renderForm(comment);
    await user.click(text());
    await user.paste(value);

    await user.click(submit());

    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(comment).not.toHaveBeenCalled();
  });

  it("keeps the text after an error, which may be done", async () => {
    const user = renderForm(() =>
      Promise.reject(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 0,
          detail: "boom",
          code: "NETWORK_ERROR",
        }),
      ),
    );
    await user.type(text(), "Keep me");

    await user.click(submit());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "GitHub may have done it",
    );
    expect(text().value).toBe("Keep me");
  });

  it("sends once while it is sent", async () => {
    const comment = vi.fn(() => new Promise(() => {}));
    const user = renderForm(comment);
    await user.type(text(), "Once");

    await user.click(submit());
    await user.click(submit());

    expect(comment).toHaveBeenCalledOnce();
    expect(text().readOnly).toBe(true);
  });
});
