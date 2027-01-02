import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { fakeSession, type IFakeSession } from "@/core/testing/fake-session";
import { TestProviders } from "@/core/testing/test-providers";
import { SessionGate } from "./session-gate.component";

function renderGate(fake: IFakeSession) {
  render(
    <TestProviders dependencies={{ session: fakeSession(fake) }}>
      <SessionGate>
        <p>The app</p>
      </SessionGate>
    </TestProviders>,
  );
}

describe("SessionGate", () => {
  it("says that it restores the session", () => {
    renderGate({ status: "restoring" });

    expect(screen.getByRole("status").textContent).toBe("Signing in…");
    expect(screen.queryByText("The app")).toBeNull();
  });

  it("does not show the sign in screen while it restores", () => {
    renderGate({ status: "restoring" });

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("is busy while it finishes a sign in", () => {
    renderGate({ status: "restoring", activity: { signingIn: true } });

    expect(
      screen
        .getByRole("button", { name: "Continue with GitHub" })
        .getAttribute("aria-busy"),
    ).toBe("true");
  });

  it("says that the session ended", () => {
    renderGate({ status: "signed-out", activity: { ended: true } });

    expect(screen.getByRole("alert").textContent).toContain(
      "The session ended",
    );
  });

  it("shows the sign in screen when a sign in fails", async () => {
    const signIn = vi.fn(async () => {});
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Error",
      status: 403,
      detail: "boom",
      code: "ACCOUNT_NOT_ALLOWED",
    });
    // A sign in that fails in the callback never leaves the restoring status.
    renderGate({ status: "restoring", activity: { error }, signIn });

    await userEvent.click(
      screen.getByRole("button", { name: "Use another account" }),
    );

    expect(signIn).toHaveBeenCalledOnce();
  });

  it("offers to sign in without a session", async () => {
    const signIn = vi.fn(async () => {});
    renderGate({ status: "signed-out", signIn });

    await userEvent.click(
      screen.getByRole("button", { name: "Continue with GitHub" }),
    );

    expect(signIn).toHaveBeenCalledOnce();
    expect(screen.queryByText("The app")).toBeNull();
  });

  it("shows the app with a session", () => {
    renderGate({ status: "signed-in" });

    expect(screen.getByText("The app")).toBeDefined();
  });

  it("shows what failed, with a retry", async () => {
    const retry = vi.fn();
    const error = new ProblemDetailsError({
      type: "about:blank",
      title: "Error",
      status: 503,
      detail: "boom",
      code: "PROVIDER_UNAVAILABLE",
    });
    renderGate({ status: "restoring", activity: { error, retry } });

    expect(screen.getByRole("alert").textContent).toContain(
      "The sign in service does not answer.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
