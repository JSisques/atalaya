import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./session.js";

const signInButton = (page: Page) =>
  page.getByRole("button", { name: "Continue with GitHub" });

test.beforeEach(({ page }) => page.goto("/?from=here"));

test("signs in, goes back to the page and keeps the session", async ({
  page,
}) => {
  await expect(signInButton(page)).toBeVisible();

  await signIn(page);
  await expect(page).toHaveURL("/?from=here");
  await page.reload();

  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  // The refresh token is in a cookie that JavaScript cannot read.
  expect(await page.context().cookies()).toContainEqual(
    expect.objectContaining({ name: "auth_refresh", httpOnly: true }),
  );
});

test("signs out, also after a reload", async ({ page }) => {
  await signIn(page);

  const signedOut = page.waitForResponse("**/api/v1/auth/sign-out");
  await page.getByRole("button", { name: "Sign out" }).click();
  expect((await signedOut).status()).toBe(204);
  await expect(signInButton(page)).toBeVisible();
  await page.reload();

  await expect(signInButton(page)).toBeVisible();
});

test("keeps out another account, also after a reload", async ({ page }) => {
  // The fake GitHub then signs in an account that is not the owner.
  await page
    .context()
    .addCookies([
      { name: "github_account", value: "other", url: "http://127.0.0.1:4010" },
    ]);

  await signInButton(page).click();
  await expect(page.getByRole("alert")).toContainText(
    "This account cannot enter",
  );
  await page.reload();

  await expect(signInButton(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeHidden();
});
