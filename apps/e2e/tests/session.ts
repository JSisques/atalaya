import { expect, type Page } from "@playwright/test";

/** Signs in as the owner at the fake GitHub, with a session of its own. */
export async function signIn(page: Page) {
  await page.getByRole("button", { name: "Continue with GitHub" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
