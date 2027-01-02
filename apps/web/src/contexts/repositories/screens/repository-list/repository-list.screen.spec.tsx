import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import type { RepositoryRestResponseDto } from "@/core/api/api.types";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { RepositoryListScreen } from "./repository-list.screen";

const repository = (
  id: number,
  name: string,
  changes: Partial<RepositoryRestResponseDto> = {},
): RepositoryRestResponseDto => ({
  id: String(id),
  name,
  url: `https://github.example/acme/${name}`,
  private: false,
  fork: false,
  pushedAt: "2020-05-01T12:00:00.000Z",
  active: false,
  ...changes,
});

const problem = (code: string, status: number) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

/** Renders the screen over repositories that the actions change. */
function renderScreen(repositories: RepositoryRestResponseDto[], fakes = {}) {
  let items = repositories;
  const set = (id: string, active: boolean) => {
    items = items.map((item) => (item.id === id ? { ...item, active } : item));
  };
  const calls = {
    find: vi.fn(async () => ({ items })),
    activate: vi.fn(async (id: string) => set(id, true)),
    deactivate: vi.fn(async (id: string) => set(id, false)),
    ...fakes,
  };
  render(
    <TestProviders dependencies={fakeRepositoryClient(calls)}>
      <RepositoryListScreen />
    </TestProviders>,
  );
  return calls;
}

const names = () =>
  screen.queryAllByRole("rowheader").map((cell) => cell.textContent);
const row = (name: string) =>
  screen.getByRole("row", { name: new RegExp(name) });
const button = (name: string) => screen.getByRole("button", { name });
const loaded = () => screen.findByRole("table", { name: "Repositories" });

const three = [
  repository(1, "api", { active: true }),
  repository(2, "docs", { fork: true, pushedAt: null }),
  repository(3, "web"),
];

describe("RepositoryListScreen", () => {
  it("stays narrow and centred in the wide layout", () => {
    renderScreen([]);

    const page = screen.getByRole("heading", { level: 1 }).parentElement!;
    expect(page.className).toContain("mx-auto");
    expect(page.className).toContain("max-w-3xl");
  });

  it("shows that it is loading", () => {
    renderScreen([], { find: () => new Promise(() => {}) });

    expect(
      screen.getByRole("status", { name: "Loading repositories" }),
    ).toBeDefined();
  });

  it("lists each repository with its link, status and last push", async () => {
    renderScreen(three);
    await loaded();

    const link = screen.getByRole("link", { name: "api" });
    expect(link.getAttribute("href")).toBe("https://github.example/acme/api");
    expect(within(row("api")).getByText("Active")).toBeDefined();
    expect(within(row("api")).getByText("May 1, 2020")).toBeDefined();
    expect(within(row("docs")).getByText("Fork")).toBeDefined();
    expect(within(row("docs")).getByText("Pending")).toBeDefined();
    expect(within(row("docs")).getByText("—")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Choose what the App can see on GitHub" })
        .getAttribute("href"),
    ).toBe("https://github.com/settings/installations");
  });

  it("leaves the year out of a push of this year", async () => {
    const pushedAt = new Date(new Date().getFullYear(), 0, 2, 12).toISOString();
    renderScreen([repository(1, "api", { pushedAt })]);
    await loaded();

    expect(within(row("api")).getByText("Jan 2")).toBeDefined();
  });

  it("puts the active ones first, and keeps the order of the API", async () => {
    renderScreen([
      repository(1, "newest"),
      repository(2, "active-new", { active: true }),
      repository(3, "older"),
      repository(4, "active-old", { active: true }),
    ]);
    await loaded();

    expect(names()).toEqual(["active-new", "active-old", "newest", "older"]);
  });

  it("filters by status, with the count of each one", async () => {
    renderScreen(three);
    await loaded();
    const user = userEvent.setup();

    expect(screen.getByRole("radio", { name: "All 3" })).toHaveProperty(
      "checked",
      true,
    );
    await user.click(screen.getByRole("radio", { name: "Active 1" }));
    expect(names()).toEqual(["api"]);
    await user.click(screen.getByRole("radio", { name: "Pending 2" }));
    expect(names()).toEqual(["docsFork", "web"]);
  });

  it("searches by name, and offers to show all when none matches", async () => {
    renderScreen(three);
    await loaded();
    const user = userEvent.setup();
    const search = screen.getByRole("searchbox", {
      name: "Search repositories by name",
    });

    await user.type(search, "WE");
    expect(names()).toEqual(["web"]);
    await user.type(search, "zz");
    expect(screen.getByText("No repository matches “WEzz”")).toBeDefined();
    await user.click(button("Show all"));

    expect(names()).toHaveLength(3);
    expect(document.activeElement).toBe(search);
  });

  it("shows 20 per page, and goes back to the first one on a search", async () => {
    renderScreen(
      Array.from({ length: 21 }, (_, index) =>
        repository(index + 1, `repo-${index + 1}`),
      ),
    );
    await loaded();
    const user = userEvent.setup();

    expect(names()).toHaveLength(20);
    await user.click(button("Next"));
    expect(names()).toEqual(["repo-21"]);
    await user.type(screen.getByRole("searchbox"), "repo");

    expect(names()).toHaveLength(20);
  });

  it("activates a repository and keeps the focus on its button", async () => {
    const calls = renderScreen(three);
    await loaded();

    await userEvent.click(button("Activate web"));

    await waitFor(() => expect(button("Deactivate web")).toBeDefined());
    expect(calls.activate.mock.calls).toEqual([["3"]]);
    expect(within(row("web")).getByText("Active")).toBeDefined();
    expect(document.activeElement).toBe(button("Deactivate web"));
    expect(screen.getByRole("radio", { name: "Active 2" })).toBeDefined();
  });

  it("asks before it deactivates a repository", async () => {
    const calls = renderScreen(three);
    await loaded();
    const user = userEvent.setup();

    await user.click(button("Deactivate api"));
    const dialog = screen.getByRole("alertdialog", {
      name: "Stop following api?",
    });
    expect(dialog.textContent).toContain(
      "It leaves the board and the metrics. What Atalaya already stored is kept, and nothing changes in GitHub.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(calls.deactivate).not.toHaveBeenCalled();
    await user.click(button("Deactivate api"));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Stop following",
      }),
    );

    await waitFor(() => expect(button("Activate api")).toBeDefined());
    expect(calls.deactivate.mock.calls).toEqual([["1"]]);
    await waitFor(() =>
      expect(document.activeElement).toBe(button("Activate api")),
    );
  });

  it("keeps the row where it was pressed until the filter changes", async () => {
    renderScreen(three);
    await loaded();
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: "Pending 2" }));

    await user.click(button("Activate web"));
    await waitFor(() => expect(button("Deactivate web")).toBeDefined());
    expect(names()).toEqual(["docsFork", "web"]);
    await user.click(screen.getByRole("radio", { name: "All 3" }));

    expect(names()).toEqual(["api", "web", "docsFork"]);
  });

  it("keeps the order after an action until the page changes", async () => {
    renderScreen(
      Array.from({ length: 21 }, (_, index) =>
        repository(index + 1, `repo-${index + 1}`),
      ),
    );
    await loaded();
    const user = userEvent.setup();

    await user.click(button("Activate repo-3"));
    await waitFor(() => expect(button("Deactivate repo-3")).toBeDefined());
    expect(names()[0]).toBe("repo-1");
    await user.click(button("Next"));
    await user.click(button("Previous"));

    expect(names()[0]).toBe("repo-3");
  });

  it("says why an action failed, and leaves the row as it was", async () => {
    renderScreen(three, {
      activate: async () => {
        throw problem("FORBIDDEN", 403);
      },
    });
    await loaded();

    await userEvent.click(button("Activate web"));

    expect((await within(row("web")).findByRole("alert")).textContent).toBe(
      "You do not have permission to do this.",
    );
    expect(within(row("web")).getByText("Pending")).toBeDefined();
    expect(button("Activate web")).toBeDefined();
  });

  it("invites to activate the first ones when none is active", async () => {
    renderScreen([repository(1, "api")]);
    await loaded();

    expect(screen.getByText("Activate your first repositories")).toBeDefined();
    await userEvent.click(button("Activate api"));

    await waitFor(() =>
      expect(screen.queryByText("Activate your first repositories")).toBeNull(),
    );
  });

  it("says that the App is not connected, and tries again", async () => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(problem("GITHUB_APP_NOT_CONNECTED", 503))
      .mockResolvedValue({ items: three });
    renderScreen([], { find });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "The Atalaya App is not connected to GitHub",
    );
    expect(
      within(alert)
        .getByRole("link", { name: "Connect the App on GitHub" })
        .getAttribute("href"),
    ).toBe("https://github.com/settings/installations");
    expect(screen.queryByRole("table")).toBeNull();
    await userEvent.click(button("Try again"));

    expect(await loaded()).toBeDefined();
  });

  it("shows any other error, and the list after a retry", async () => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(problem("GITHUB_UNAVAILABLE", 503))
      .mockResolvedValue({ items: three });
    renderScreen([], { find });

    expect((await screen.findByRole("alert")).textContent).toContain(
      "GitHub does not answer. Try again later.",
    );
    await userEvent.click(button("Try again"));

    expect(await loaded()).toBeDefined();
  });
});
