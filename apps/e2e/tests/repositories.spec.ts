import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./session.js";

// Each test that acts on a repository has its own: they run in parallel, and the
// database keeps what other runs stored.
async function find(page: Page, name: string) {
  await page.getByRole("searchbox").fill(name);
  return page.getByRole("row", { name });
}

test.beforeEach(({ page }) => page.goto("/"));

test("activates and deactivates a repository", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Settings" }).click();
  let row = await find(page, "e2e-toggle");
  // Exact: "Deactivate" also has "activate".
  const button = (name: string) =>
    row.getByRole("button", { name, exact: true });
  const deactivate = async () => {
    await button("Deactivate e2e-toggle").click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Stop following" })
      .click();
    await expect(button("Activate e2e-toggle")).toBeFocused();
  };
  // A run that failed can have left it active.
  await expect(row.getByRole("button")).toBeVisible();
  if (await button("Deactivate e2e-toggle").isVisible()) await deactivate();

  await button("Activate e2e-toggle").click();
  await expect(button("Deactivate e2e-toggle")).toBeFocused();
  await page.reload();
  row = await find(page, "e2e-toggle");
  await expect(row.getByRole("cell", { name: "Active" })).toBeVisible();

  await deactivate();
  await page.reload();
  row = await find(page, "e2e-toggle");
  await expect(row.getByRole("cell", { name: "Pending" })).toBeVisible();
});

test("tells a user who can only read that they cannot activate", async ({
  page,
}) => {
  await signIn(page, "reader");
  await page.getByRole("link", { name: "Settings" }).click();
  const row = await find(page, "e2e-reader");

  await row.getByRole("button", { name: "Activate e2e-reader" }).click();

  await expect(row.getByRole("alert")).toHaveText(
    "You do not have permission to do this.",
  );
  await expect(row.getByRole("cell", { name: "Pending" })).toBeVisible();
});

test("shows its texts in Spanish", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("es");

  await expect(
    page.getByRole("heading", { name: "Repositorios" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Activar e2e-spanish" }),
  ).toBeVisible();
});
