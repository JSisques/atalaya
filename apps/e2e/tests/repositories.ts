import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

/** Runs SQL in the PostgreSQL of the API: the rows of the worker, not running. */
export function store(rows: string) {
  execFileSync(
    "docker",
    "compose -f ../api/docker-compose.yml exec -T postgres psql -U atalaya -d atalaya -v ON_ERROR_STOP=1".split(
      " ",
    ),
    { input: rows },
  );
}

/** Activates a repository in Settings, if it is not yet. */
export async function activate(page: Page, name: string) {
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("searchbox").fill(name);
  const row = page.getByRole("row", { name });
  // Another run can have left it active.
  await expect(row.getByRole("button")).toBeVisible();
  const button = row.getByRole("button", {
    name: `Activate ${name}`,
    exact: true,
  });
  if (await button.isVisible()) await button.click();
  await expect(
    row.getByRole("button", { name: `Deactivate ${name}` }),
  ).toBeVisible();
}
