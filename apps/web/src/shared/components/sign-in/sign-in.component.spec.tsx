import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { type ISignInProps, SignIn } from "./sign-in.component";

const problem = (status: number, code: string) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

function renderSignIn(props: Partial<ISignInProps> = {}) {
  const onSignIn = vi.fn();
  render(<SignIn onSignIn={onSignIn} {...props} />);
  return { onSignIn };
}

const main = () =>
  screen.queryByRole("button", { name: "Continue with GitHub" });

describe("SignIn", () => {
  it("offers to continue with GitHub", async () => {
    const { onSignIn } = renderSignIn();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Atalaya",
    );
    expect(
      screen.getByText("The work of your GitHub repositories in one place."),
    ).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(main()!.getAttribute("aria-busy")).toBeNull();

    await userEvent.click(main()!);

    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it("is busy while it signs in, and cannot be pressed again", async () => {
    const { onSignIn } = renderSignIn({ signingIn: true });

    expect(main()!.getAttribute("aria-busy")).toBe("true");
    expect(main()!.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("Signing in");
    await userEvent.click(main()!);

    expect(onSignIn).not.toHaveBeenCalled();
  });

  it("rejects another account, and offers to use another one", async () => {
    const { onSignIn } = renderSignIn({
      error: problem(403, "ACCOUNT_NOT_ALLOWED"),
    });

    const alert = screen.getByRole("alert").textContent;
    expect(alert).toContain("This account cannot enter");
    expect(alert).toContain("Atalaya is only for its owner.");
    expect(main()).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Use another account" }),
    );

    expect(onSignIn).toHaveBeenCalledOnce();
  });

  it("says that GitHub did not answer, with no retry button", () => {
    renderSignIn({ error: problem(503, "PROVIDER_UNAVAILABLE") });

    const alert = screen.getByRole("alert").textContent;
    expect(alert).toContain("GitHub did not answer");
    expect(alert).toContain("You are not signed in. Try again in a moment.");
    expect(screen.getAllByRole("button")).toEqual([main()]);
  });

  it.each([
    ["SIGN_IN_FAILED", "The sign in did not finish."],
    ["UNAUTHENTICATED", "You need to sign in to continue."],
  ])("explains %s and keeps the button", (code, text) => {
    renderSignIn({ error: problem(401, code) });

    expect(screen.getByRole("alert").textContent).toBe(text);
    expect(main()).not.toBeNull();
  });

  it("says that the session ended", () => {
    renderSignIn({ ended: true });

    const alert = screen.getByRole("alert").textContent;
    expect(alert).toContain("The session ended");
    expect(alert).toContain("Sign in again to continue.");
    expect(main()).not.toBeNull();
  });
});
