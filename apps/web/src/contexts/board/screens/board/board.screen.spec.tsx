import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation, useNavigate } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { BoardScreen } from "./board.screen";

const item = (
  number: number,
  title: string,
  changes: Partial<BoardItemRestResponseDto> = {},
): BoardItemRestResponseDto => ({
  id: String(number),
  type: "issue",
  project: "api",
  number,
  title,
  url: `https://github.example/acme/api/issues/${number}`,
  column: "backlog",
  status: null,
  closeReason: null,
  draft: false,
  pullRequests: [],
  ...changes,
});

const items = [
  item(1, "Plan it"),
  item(2, "Build it", {
    column: "in-progress",
    status: "In progress",
    pullRequests: [
      {
        project: "api",
        number: 9,
        title: "Build",
        url: "https://github.example/acme/api/pull/9",
        state: "draft",
      },
    ],
  }),
  item(3, "Bump vite", {
    type: "pull-request",
    project: "web",
    column: "in-review",
  }),
  item(4, "Ship it", {
    project: "web",
    column: "done",
    closeReason: "completed",
  }),
  item(5, "Drop it", { column: "done", closeReason: "not-planned" }),
  item(6, "Said twice", { column: "done", closeReason: "duplicate" }),
];

let query = "";
function Url() {
  query = decodeURIComponent(useLocation().search);
  const navigate = useNavigate();
  return <button onClick={() => void navigate(-1)}>Back</button>;
}

function renderScreen(url = "/", find = async () => ({ items })) {
  render(
    <TestProviders url={url} dependencies={fakeBoardClient({ find })}>
      <BoardScreen />
      <Url />
    </TestProviders>,
  );
  return userEvent.setup();
}

const column = (name: string) =>
  screen.getByRole("region", { name: new RegExp(`^${name} \\d`) });
const titles = (name: string) =>
  within(column(name))
    .queryAllByRole("listitem")
    .map(
      (card) => within(card).getAllByRole("link")[0]!.textContent.split(",")[0],
    );
const board = () => ({
  backlog: titles("Backlog"),
  progress: titles("In progress"),
  review: titles("In review"),
  done: titles("Done"),
});
const loaded = () => screen.findByRole("region", { name: /^Backlog/ });
const search = () =>
  screen.getByRole<HTMLInputElement>("searchbox", {
    name: "Search by title, project or #number",
  });
const project = () =>
  screen.getByRole<HTMLSelectElement>("combobox", { name: "Project" });
const notPlanned = () =>
  screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Not planned and duplicates",
  });
const count = () => screen.getByRole("status").textContent;
const clear = () => screen.queryByRole("button", { name: "Clear" });

describe("BoardScreen", () => {
  it("shows each item in its column, without the not planned ones", async () => {
    renderScreen();
    await loaded();

    expect(screen.getByRole("heading", { name: "Board" })).toBeDefined();
    expect(board()).toEqual({
      backlog: ["Plan it"],
      progress: ["Build it"],
      review: ["Bump vite"],
      done: ["Ship it"],
    });
    expect(column("Done").getAttribute("aria-labelledby")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Done 1" })).toBeDefined();
    expect(count()).toBe("4 of 6 items");
    expect(notPlanned().checked).toBe(false);
    expect(clear()).toBeNull();
    // A pull request hangs from its issue, or has its own card.
    expect(
      within(column("In progress")).getByRole("link", {
        name: "#9 draft, pull request on GitHub",
      }),
    ).toBeDefined();
    expect(
      within(column("In review")).getByText("Pull request without an issue"),
    ).toBeDefined();
  });

  it("adds the not planned and duplicate ones with their filter", async () => {
    const user = renderScreen();
    await loaded();

    await user.click(notPlanned());

    expect(titles("Done")).toEqual(["Ship it", "Drop it", "Said twice"]);
    expect(count()).toBe("6 of 6 items");
    expect(query).toContain("filter[notPlanned][eq]=true");
    await user.click(notPlanned());
    expect(titles("Done")).toEqual(["Ship it"]);
    expect(query).not.toContain("notPlanned");
  });

  it("filters by project, and keeps the other parameters", async () => {
    const user = renderScreen("/?from=here");
    await loaded();
    expect(query).toBe("?from=here");
    expect(
      within(project())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["All projects", "api", "web"]);

    await user.selectOptions(project(), "web");

    expect(board()).toEqual({
      backlog: [],
      progress: [],
      review: ["Bump vite"],
      done: ["Ship it"],
    });
    expect(count()).toBe("2 of 6 items");
    expect(query).toContain("from=here");
    expect(query).toContain("filter[project][eq]=web");
    await user.selectOptions(project(), "All projects");
    expect(count()).toBe("4 of 6 items");
    expect(query).toContain("from=here");
    expect(query).not.toContain("project");
  });

  it.each([
    ["BUILD", "Build it"],
    ["web", "Ship it"],
    ["#1", "Plan it"],
  ])("searches %s, and writes it to the URL", async (text, found) => {
    const user = renderScreen();
    await loaded();

    await user.type(search(), text);

    expect(Object.values(board()).flat()).toContain(found);
    expect(Object.values(board()).flat()).toHaveLength(text === "web" ? 2 : 1);
    await waitFor(() =>
      expect(query).toContain(`filter[text][contains]=${text}`),
    );
  });

  it("reads the filters from the URL, and follows back", async () => {
    const user = renderScreen();
    await loaded();
    await user.selectOptions(project(), "web");

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(project().value).toBe("");
    expect(count()).toBe("4 of 6 items");
  });

  it("opens a shared link with its filters", async () => {
    renderScreen(
      "/?filter[text][contains]=it&filter[project][eq]=api&filter[notPlanned][eq]=true",
    );
    await loaded();

    expect(search().value).toBe("it");
    expect(project().value).toBe("api");
    expect(notPlanned().checked).toBe(true);
    expect(count()).toBe("3 of 6 items");
    expect(clear()).not.toBeNull();
  });

  it("ignores a wrong parameter", async () => {
    renderScreen(
      "/?filter[project][zz]=web&filter[nope][eq]=1&filter[notPlanned][eq]=yes&filter[=2&page=x",
    );
    await loaded();

    expect(count()).toBe("4 of 6 items");
    expect(project().value).toBe("");
    expect(notPlanned().checked).toBe(false);
  });

  it("keeps a project without items as the chosen one", async () => {
    renderScreen("/?filter[project][eq]=gone");

    expect(
      await screen.findByText("No issues match these filters"),
    ).toBeDefined();
    expect(project().value).toBe("gone");
    expect(count()).toBe("0 of 6 items");
  });

  it("offers to clear the filters when nothing matches", async () => {
    const user = renderScreen("/?from=here&filter[project][eq]=web");
    await loaded();
    await user.type(search(), "zzz");
    expect(screen.getByText("No issues match these filters")).toBeDefined();
    expect(
      screen.getByText("Try another search, or clear the filters."),
    ).toBeDefined();
    expect(screen.queryByRole("region")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(count()).toBe("4 of 6 items");
    expect(search().value).toBe("");
    expect(project().value).toBe("");
    expect(document.activeElement).toBe(search());
    await waitFor(() => expect(query).toBe("?from=here&page=1&pageSize=20"));
    // The text that was not in the URL yet does not come back.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(query).not.toContain("zzz");
  });

  it("clears every filter from the toolbar", async () => {
    const user = renderScreen("/?filter[notPlanned][eq]=true");
    await loaded();

    await user.click(clear()!);

    expect(notPlanned().checked).toBe(false);
    expect(clear()).toBeNull();
    expect(document.activeElement).toBe(search());
  });

  it("shows one column on mobile, chosen with a radio, In progress first", async () => {
    const user = renderScreen();
    await loaded();
    const radio = (name: string) =>
      screen.getByRole<HTMLInputElement>("radio", { name });
    const onMobile = () =>
      screen
        .getAllByRole("region")
        .filter((region) => !region.className.includes("max-md:hidden"))
        .map((region) => region.querySelector("h2")!.textContent);

    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(radio("In progress 1").checked).toBe(true);
    expect(onMobile()).toEqual(["In progress 1"]);
    await user.click(radio("Done 1"));

    expect(onMobile()).toEqual(["Done 1"]);
    expect(query).toBe("");
  });

  it("says that the board is empty, with a link to the repositories", async () => {
    renderScreen("/", async () => ({ items: [] }));

    expect(await screen.findByText("The board is empty")).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "Activate repositories in Settings" })
        .getAttribute("href"),
    ).toBe("/settings/repositories");
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("shows that it is loading", () => {
    renderScreen("/", () => new Promise(() => {}));

    expect(
      screen.getByRole("status", { name: "Loading the board" }),
    ).toBeDefined();
  });

  it("shows an error, and the board after a retry", async () => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 403,
          detail: "boom",
          code: "FORBIDDEN",
        }),
      )
      .mockResolvedValue({ items });
    const user = renderScreen("/", find);

    expect((await screen.findByRole("alert")).textContent).toContain(
      "You do not have permission to do this.",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await loaded()).toBeDefined();
  });
});
