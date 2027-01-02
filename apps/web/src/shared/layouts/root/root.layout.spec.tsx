import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { fakeSession } from "@/core/testing/fake-session";
import { TestProviders } from "@/core/testing/test-providers";
import { RootLayout } from "./root.layout";

describe("RootLayout", () => {
  it("shows the controls, and an error of the page with a retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const logger = { log: vi.fn() };
    let fails = true;
    function Page() {
      if (fails) throw new Error("broken");
      return <p>The page</p>;
    }

    render(
      <TestProviders dependencies={{ logger }}>
        <Routes>
          <Route element={<RootLayout />}>
            <Route index element={<Page />} />
          </Route>
        </Routes>
      </TestProviders>,
    );

    expect(screen.getByRole("combobox", { name: "Language" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Dark theme" })).toBeDefined();
    expect(screen.getByRole("alert")).toBeDefined();
    expect(logger.log).toHaveBeenCalled();

    fails = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("The page")).toBeDefined();
  });

  it("offers to sign out only with a session", async () => {
    const signOut = vi.fn(async () => {});
    const view = (session: ReturnType<typeof fakeSession>) => (
      <TestProviders dependencies={{ session }}>
        <RootLayout />
      </TestProviders>
    );
    const signedIn = render(view(fakeSession({ signOut })));

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();

    signedIn.unmount();
    render(view(fakeSession({ status: "signed-out" })));
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("has no app header without a session, but keeps the controls", () => {
    render(
      <TestProviders
        dependencies={{ session: fakeSession({ status: "signed-out" }) }}
      >
        <RootLayout />
      </TestProviders>,
    );

    expect(screen.queryByRole("link", { name: "Atalaya" })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Language" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Dark theme" })).toBeDefined();
  });

  it("links to the settings only with a session", () => {
    const view = (session: ReturnType<typeof fakeSession>) => (
      <TestProviders dependencies={{ session }}>
        <RootLayout />
      </TestProviders>
    );
    const signedIn = render(view(fakeSession()));

    expect(
      screen.getByRole("link", { name: "Settings" }).getAttribute("href"),
    ).toBe("/settings/repositories");

    signedIn.unmount();
    render(view(fakeSession({ status: "signed-out" })));
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
  });

  it("links to the board and the projects, before the settings", () => {
    render(
      <TestProviders url="/">
        <RootLayout />
      </TestProviders>,
    );

    const [board, projects, settings] = within(
      screen.getByRole("navigation", { name: "Main" }),
    ).getAllByRole("link");
    expect(board!.textContent).toBe("Board");
    expect(board!.getAttribute("href")).toBe("/");
    expect(board!.getAttribute("aria-current")).toBe("page");
    expect(projects!.textContent).toBe("Projects");
    expect(projects!.getAttribute("href")).toBe("/projects");
    expect(settings!.textContent).toBe("Settings");
    expect(settings!.getAttribute("aria-current")).toBeNull();
  });

  it("gives the pages the whole width", () => {
    render(
      <TestProviders>
        <RootLayout />
      </TestProviders>,
    );

    expect(screen.getByRole("main").parentElement!.className).not.toContain(
      "max-w-",
    );
  });
});
