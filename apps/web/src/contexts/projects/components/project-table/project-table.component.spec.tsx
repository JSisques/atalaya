import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectRestResponseDto } from "@/core/api/api.types";
import { TestProviders } from "@/core/testing/test-providers";
import { ProjectTable } from "./project-table.component";

const URL = "https://github.example/acme/api";
// Local times, as the days are the ones of the calendar of the user.
const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour).toISOString();

const project = (
  changes: Partial<ProjectRestResponseDto> = {},
): ProjectRestResponseDto => ({
  id: "1",
  name: "api",
  url: URL,
  currentVersion: null,
  releases: [],
  tags: [],
  ...changes,
});

const released = (date: string) =>
  project({
    currentVersion: { tag: "v1.0.0", url: `${URL}/releases/v1.0.0`, date },
  });

const table = (...projects: ProjectRestResponseDto[]) => (
  <TestProviders>
    <ProjectTable projects={projects} />
  </TestProviders>
);

const toggle = (name: string) => screen.getByRole("button", { name });

describe("ProjectTable", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 10, 0, 30));
  });
  afterEach(async () => {
    vi.useRealTimers();
    await i18n.changeLanguage("en");
  });

  it("names its columns, and links each current version to GitHub", () => {
    render(table(released(at(2026, 3, 10, 0))));

    expect(screen.getByRole("table", { name: "Projects" })).toBeDefined();
    expect(
      screen.getAllByRole("columnheader").map((cell) => cell.textContent),
    ).toEqual(["Project", "Current version"]);
    expect(screen.getByRole("rowheader", { name: "api" })).toBeDefined();
    const link = screen.getByRole("link", { name: "v1.0.0" });
    expect(link.getAttribute("href")).toBe(`${URL}/releases/v1.0.0`);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it.each([
    [at(2026, 3, 10, 0), "today"],
    // Less than an hour before, but the day before.
    [at(2026, 3, 9, 23), "yesterday"],
    [at(2026, 3, 7, 23), "3 days ago"],
  ])("counts the calendar days since %s", (date, text) => {
    render(table(released(date)));

    expect(screen.getByText(text).closest("time")!.dateTime).toBe(date);
  });

  it("says the day in the language of the user", async () => {
    await i18n.changeLanguage("es");

    render(table(released(at(2026, 3, 7))));

    expect(screen.getByText("hace 3 días")).toBeDefined();
  });

  it("says when a project has no version yet", () => {
    render(table(project()));

    expect(screen.getByText("No version yet")).toBeDefined();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("opens and closes the releases and tags of each project", async () => {
    render(table(project(), project({ id: "2", name: "web" })));
    const user = userEvent.setup({ advanceTimers: () => {} });

    expect(toggle("api").getAttribute("aria-expanded")).toBe("false");
    const detail = document.getElementById(
      toggle("api").getAttribute("aria-controls")!,
    )!;
    expect(detail.hidden).toBe(true);
    await user.click(toggle("api"));
    await user.click(toggle("web"));

    expect(toggle("api").getAttribute("aria-expanded")).toBe("true");
    expect(detail.hidden).toBe(false);
    expect(
      screen.getByRole("region", { name: "Releases of api" }),
    ).toBeDefined();
    expect(screen.getByRole("region", { name: "Tags of web" })).toBeDefined();
    await user.click(toggle("api"));

    expect(detail.hidden).toBe(true);
    expect(screen.queryByRole("region", { name: "Tags of api" })).toBeNull();
    expect(screen.getByRole("region", { name: "Tags of web" })).toBeDefined();
  });

  it("lists the releases and tags, with their links and dates", async () => {
    const release = {
      name: null,
      prerelease: false,
      publishedAt: at(2026, 1, 2),
    };
    render(
      table(
        project({
          releases: [
            {
              ...release,
              tag: "v2.0.0-rc.1",
              prerelease: true,
              url: `${URL}/releases/rc`,
            },
            {
              ...release,
              tag: "v1.0.0",
              url: `${URL}/releases/one`,
              publishedAt: at(2020, 5, 1),
            },
          ],
          tags: [
            {
              name: "v0.1.0",
              url: `${URL}/tree/v0.1.0`,
              taggedAt: at(2026, 2, 3),
            },
          ],
        }),
      ),
    );
    await userEvent.setup({ advanceTimers: () => {} }).click(toggle("api"));

    const releases = within(
      screen.getByRole("region", { name: "Releases of api" }),
    );
    const [newest, oldest] = releases.getAllByRole("listitem");
    expect(newest!.textContent).toBe("v2.0.0-rc.1PrereleaseJan 2");
    expect(oldest!.textContent).toBe("v1.0.0May 1, 2020");
    const link = releases.getByRole("link", { name: "v1.0.0" });
    expect(link.getAttribute("href")).toBe(`${URL}/releases/one`);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    const tags = within(screen.getByRole("region", { name: "Tags of api" }));
    expect(tags.getByRole("listitem").textContent).toBe("v0.1.0Feb 3");
    expect(
      tags.getByRole("link", { name: "v0.1.0" }).getAttribute("href"),
    ).toBe(`${URL}/tree/v0.1.0`);
  });

  it("says when there is no release and no tag", async () => {
    render(table(project()));
    await userEvent.setup({ advanceTimers: () => {} }).click(toggle("api"));

    expect(screen.getByText("No release yet")).toBeDefined();
    expect(screen.getByText("No tag yet")).toBeDefined();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
