import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardIssueEditForm } from "./board-issue-edit-form.component";

const renderForm = (
  edit: (body: unknown) => Promise<unknown>,
  description = "one\r\ntwo",
) => {
  const onClose = vi.fn();
  render(
    <TestProviders dependencies={fakeBoardClient({ edit })}>
      <BoardIssueEditForm
        id="1"
        title="Add Badge"
        description={description}
        onClose={onClose}
      />
    </TestProviders>,
  );
  return { onClose, user: userEvent.setup() };
};
const box = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const press = (name: string) => screen.getByRole("button", { name });

describe("BoardIssueEditForm", () => {
  it("starts with the detail, and only closes without a change", async () => {
    const edit = vi.fn(async () => {});
    const { onClose, user } = renderForm(edit);
    expect(box("Title").value).toBe("Add Badge");
    expect(box("Description").value).toBe("one\ntwo");
    await waitFor(() => expect(document.activeElement).toBe(box("Title")));
    await user.type(box("Title"), " ");

    await user.click(press("Save"));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(edit).not.toHaveBeenCalled();
  });

  it.each([
    ["Title", " now", { id: "1", title: "Add Badge now" }],
    ["Description", "!", { id: "1", description: "one\ntwo!" }],
  ])("sends only the %s that changed", async (name, text, body) => {
    const edit = vi.fn(async () => {});
    const { onClose, user } = renderForm(edit);
    await user.type(box(name), text);

    await user.click(press("Save"));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(edit).toHaveBeenCalledExactlyOnceWith(body);
    expect(screen.getByText("Issue updated")).toBeDefined();
  });

  it("deletes the description with an empty one", async () => {
    const edit = vi.fn(async () => {});
    const { user } = renderForm(edit);
    await user.clear(box("Description"));

    await user.click(press("Save"));

    expect(edit).toHaveBeenCalledExactlyOnceWith({
      id: "1",
      description: "",
    });
  });

  it("requires a title", async () => {
    const edit = vi.fn(async () => {});
    const { onClose, user } = renderForm(edit);
    await user.clear(box("Title"));

    await user.click(press("Save"));

    expect(screen.getByRole("alert").textContent).toBe(
      "This field is required",
    );
    expect(edit).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps what was typed after an error", async () => {
    const { onClose, user } = renderForm(() =>
      Promise.reject(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 422,
          detail: "boom",
          code: "GITHUB_ISSUE_REJECTED",
        }),
      ),
    );
    await user.type(box("Title"), " now");

    await user.click(press("Save"));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "GitHub does not allow this change.",
    );
    expect(box("Title").value).toBe("Add Badge now");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes with Cancel, which waits for a request", async () => {
    const edit = vi.fn(() => new Promise(() => {}));
    const { onClose, user } = renderForm(edit);
    await user.click(press("Cancel"));
    expect(onClose).toHaveBeenCalledOnce();
    onClose.mockClear();

    await user.type(box("Title"), " now");
    await user.click(press("Save"));
    await user.click(press("Save"));
    await user.click(press("Cancel"));

    expect(edit).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
  });
});
