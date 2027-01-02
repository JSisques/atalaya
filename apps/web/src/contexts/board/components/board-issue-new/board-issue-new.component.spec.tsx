import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardIssueNew } from "./board-issue-new.component";

const repository = (id: string, name: string, active = true) => ({
  id,
  name,
  url: `https://github.example/acme/${name}`,
  private: false,
  fork: false,
  pushedAt: null,
  active,
});
const repositories = async () => ({
  items: [repository("1", "api"), repository("2", "old", false)],
});

const problem = (code: string, status: number) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

async function open(fakes: Parameters<typeof fakeBoardClient>[0] = {}) {
  render(
    <TestProviders dependencies={fakeBoardClient({ repositories, ...fakes })}>
      <BoardIssueNew project="" />
    </TestProviders>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "New issue" }));
  return user;
}

const title = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });
const submit = () => screen.getByRole("button", { name: "Create issue" });
const dialog = () => screen.queryByRole("dialog", { name: "New issue" });
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(
    await screen.findByRole("combobox", { name: "Repository" }),
    "api",
  );
  await user.type(title(), "Broken");
}

describe("BoardIssueNew", () => {
  it("reads the repositories only when it opens", async () => {
    const read = vi.fn(repositories);
    render(
      <TestProviders dependencies={fakeBoardClient({ repositories: read })}>
        <BoardIssueNew project="" />
      </TestProviders>,
    );
    expect(read).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "New issue" }));

    const select = await screen.findByRole<HTMLSelectElement>("combobox", {
      name: "Repository",
    });
    // Without the inactive one.
    expect([...select.options].map((o) => o.textContent)).toEqual([
      "Choose a repository",
      "api",
    ]);
    expect(read).toHaveBeenCalledOnce();
  });

  it("says that it is loading the repositories", async () => {
    await open({ repositories: () => new Promise(() => {}) });

    expect(screen.getByRole("status").textContent).toBe("Loading repositories");
  });

  it("offers to retry when the repositories fail", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(problem("FORBIDDEN", 403))
      .mockImplementation(repositories);
    const user = await open({ repositories: read });

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("combobox", { name: "Repository" }),
    ).toBeDefined();
  });

  it("links to Settings without active repositories", async () => {
    await open({ repositories: async () => ({ items: [] }) });

    expect(await screen.findByText("No active repositories")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Activate repositories in Settings" })
        .getAttribute("href"),
    ).toBe("/settings/repositories");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("closes and says which issue was created", async () => {
    const create = vi.fn(async () => ({
      id: "1/issue/4",
      project: "api",
      number: 4,
    }));
    const user = await open({ create });
    await fill(user);

    await user.click(submit());

    await waitFor(() => expect(dialog()).toBeNull());
    expect(screen.getByText("Issue created")).toBeDefined();
    expect(screen.getByText("api #4")).toBeDefined();
    expect(create).toHaveBeenCalledExactlyOnceWith({
      repositoryId: "1",
      type: "feature",
      title: "Broken",
      description: "",
    });
  });

  it("keeps what was typed after an error, and sends it again", async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce(problem("GITHUB_ISSUE_REJECTED", 422))
      .mockResolvedValue({ id: "1/issue/4", project: "api", number: 4 });
    const user = await open({ create });
    await fill(user);

    await user.click(submit());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "GitHub does not allow this change.",
    );
    expect(title().value).toBe("Broken");
    await user.click(submit());
    await waitFor(() => expect(dialog()).toBeNull());
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("says that GitHub may have done it when there is no answer", async () => {
    const user = await open({
      create: () => Promise.reject(problem("NETWORK_ERROR", 0)),
    });
    await fill(user);

    await user.click(submit());

    expect((await screen.findByRole("alert")).textContent).toContain(
      "GitHub may have done it",
    );
  });

  it("sends once, and does not close while it is sent", async () => {
    const create = vi.fn(() => new Promise(() => {}));
    const user = await open({ create });
    await fill(user);

    await user.click(submit());
    await user.click(submit());
    await user.type(title(), "{Enter}");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(create).toHaveBeenCalledOnce();
    expect(dialog()).not.toBeNull();
  });

  it("forgets the text and the error when it is opened again", async () => {
    const user = await open({
      create: () => Promise.reject(problem("GITHUB_ISSUE_FAILED", 503)),
    });
    await fill(user);
    await user.click(submit());
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(dialog()).toBeNull());
    await user.click(screen.getByRole("button", { name: "New issue" }));

    await screen.findByRole("combobox", { name: "Repository" });
    expect(title().value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
