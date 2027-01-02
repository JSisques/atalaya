import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeProjectClient } from "@/contexts/projects/utils/fake-project-client/fake-project-client.util";
import { ProjectListScreen } from "./project-list.screen";

const projects = {
  items: [
    {
      id: "1",
      name: "api",
      url: "https://github.example/acme/api",
      currentVersion: null,
      releases: [],
      tags: [],
    },
  ],
};

function renderScreen(find: () => Promise<unknown>) {
  render(
    <TestProviders dependencies={fakeProjectClient({ find })}>
      <ProjectListScreen />
    </TestProviders>,
  );
}

const loaded = () => screen.findByRole("table", { name: "Projects" });

describe("ProjectListScreen", () => {
  it("shows that it is loading", () => {
    renderScreen(() => new Promise(() => {}));

    expect(
      screen.getByRole("status", { name: "Loading projects" }),
    ).toBeDefined();
  });

  it("shows the projects under its title", async () => {
    renderScreen(async () => projects);

    await loaded();
    expect(
      screen.getByRole("heading", { level: 1, name: "Projects" }),
    ).toBeDefined();
    expect(screen.getByRole("rowheader", { name: "api" })).toBeDefined();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("sends to the settings when there is no project", async () => {
    renderScreen(async () => ({ items: [] }));

    const link = await screen.findByRole("link", {
      name: "Choose repositories",
    });
    expect(link.getAttribute("href")).toBe("/settings/repositories");
    expect(screen.getByText("No projects yet")).toBeDefined();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it.each([
    ["GITHUB_UNAVAILABLE", "GitHub does not answer. Try again later."],
    ["GITHUB_APP_NOT_CONNECTED", "The Atalaya App is not connected to GitHub"],
  ])("says %s, and shows the projects after a retry", async (code, text) => {
    const find = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 503,
          detail: "boom",
          code,
        }),
      )
      .mockResolvedValue(projects);
    renderScreen(find);

    expect((await screen.findByRole("alert")).textContent).toContain(text);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await loaded()).toBeDefined();
  });
});
