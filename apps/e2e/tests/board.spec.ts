import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signIn } from "./session.js";

// The tables of the worker, which does not run here: the rows that it would
// write for `e2e-board`, whose id is the one of the fake GitHub.
const REPOSITORY = "900003";
const URL = "https://github.example/acme/e2e-board";
const ROWS = `
  insert into pull_request (id, repository_id, number, title, url, opened_at,
    draft, base_branch, head_branch, labels, assignees, referenced_by)
  values ('e2e-board-pr', '${REPOSITORY}', 3, 'Close the started one',
    '${URL}/pull/3', now(), false, 'main', 'started', '{}', '{}', '{}')
  on conflict (id) do nothing;
  insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
    status_id, status_name, labels, assignees, blocked_by, pull_requests,
    referenced_by)
  values
    ('e2e-board-started', '${REPOSITORY}', 1, 'A started issue',
      '${URL}/issues/1', now(), null, '4', 'In progress', '{}', '{}', '{}',
      '{e2e-board-pr}', '{}'),
    ('e2e-board-closed', '${REPOSITORY}', 2, 'A closed issue',
      '${URL}/issues/2', now(), now(), '5', 'Done', '{}', '{}', '{}', '{}', '{}')
  -- Done only has what was closed lately.
  on conflict (id) do update set closed_at = excluded.closed_at;
`;

test("shows the board of a project, and keeps its filter", async ({ page }) => {
  execFileSync(
    "docker",
    "compose -f ../api/docker-compose.yml exec -T postgres psql -U atalaya -d atalaya -v ON_ERROR_STOP=1".split(
      " ",
    ),
    { input: ROWS },
  );
  await page.goto("/");
  await signIn(page);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("searchbox").fill("e2e-board");
  const row = page.getByRole("row", { name: "e2e-board" });
  // Another run can have left it active.
  await expect(row.getByRole("button")).toBeVisible();
  const activate = row.getByRole("button", {
    name: "Activate e2e-board",
    exact: true,
  });
  if (await activate.isVisible()) await activate.click();
  await expect(
    row.getByRole("button", { name: "Deactivate e2e-board" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Board", exact: true }).click();
  const project = page.getByRole("combobox", { name: "Project" });
  await project.selectOption("e2e-board");
  const column = (name: string) =>
    page.getByRole("region", { name: new RegExp(`^${name} \\d`) });

  const started = column("In progress").getByRole("listitem");
  await expect(started).toHaveCount(1);
  await expect(
    started.getByRole("link", { name: /^A started issue/ }),
  ).toBeVisible();
  await expect(started.getByRole("link", { name: /^#3 open/ })).toHaveAttribute(
    "href",
    `${URL}/pull/3`,
  );
  await expect(column("Done")).toContainText("A closed issue");
  await expect(column("Backlog")).toContainText("No issues here");
  await expect(column("In review")).toContainText("No issues here");

  await page.reload();

  await expect(project).toHaveValue("e2e-board");
  await expect(page.getByRole("status")).toContainText(/^2 of \d+ items$/);
});
