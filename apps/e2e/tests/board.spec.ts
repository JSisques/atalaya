import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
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

const MOVE_URL = "https://github.example/acme/e2e-move";
const MOVE_ROWS = `
  insert into issue (id, repository_id, number, title, url, opened_at, status_id,
    status_name, labels, assignees, blocked_by, pull_requests, referenced_by)
  values
    ('e2e-move-accepted', '900004', 1, 'A movable issue', '${MOVE_URL}/issues/1',
      now(), '4', 'In progress', '{}', '{}', '{}', '{}', '{}'),
    ('e2e-move-rejected', '900004', 2, 'A stuck issue', '${MOVE_URL}/issues/2',
      now(), '4', 'In progress', '{}', '{}', '{}', '{}', '{}')
  on conflict (id) do nothing;
`;

// Of another run. Only the test that moves the card: the others run at once.
const MOVE_RESET =
  "delete from issue_move where issue_id = 'e2e-move-accepted';";

/** Stores the rows, signs in, and opens the board with only that project. */
async function openBoard(page: Page, project: string, rows: string) {
  execFileSync(
    "docker",
    "compose -f ../api/docker-compose.yml exec -T postgres psql -U atalaya -d atalaya -v ON_ERROR_STOP=1".split(
      " ",
    ),
    { input: rows },
  );
  await page.goto("/");
  await signIn(page);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("searchbox").fill(project);
  const row = page.getByRole("row", { name: project });
  // Another run can have left it active.
  await expect(row.getByRole("button")).toBeVisible();
  const activate = row.getByRole("button", {
    name: `Activate ${project}`,
    exact: true,
  });
  if (await activate.isVisible()) await activate.click();
  await expect(
    row.getByRole("button", { name: `Deactivate ${project}` }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Board", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Project", exact: true })
    .selectOption(project);
}

const columnOf = (page: Page) => (name: string) =>
  page.getByRole("region", { name: new RegExp(`^${name} \\d`) });

test("shows the board of a project, and keeps its filter", async ({ page }) => {
  await openBoard(page, "e2e-board", ROWS);
  const project = page.getByRole("combobox", { name: "Project", exact: true });
  const column = columnOf(page);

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

test("moves a card to Done and out of it, and keeps it there", async ({
  page,
}) => {
  await openBoard(page, "e2e-move", MOVE_RESET + MOVE_ROWS);
  const column = columnOf(page);
  const card = page
    .getByRole("listitem")
    .filter({ hasText: "A movable issue" });

  await card.dragTo(column("Done"));

  await expect(page.getByText("Moved to Done")).toBeVisible();
  await expect(column("Done")).toContainText("A movable issue");
  // From the API now: the worker did not read GitHub again.
  await page.reload();
  await expect(column("Done")).toContainText("A movable issue");

  await page
    .getByRole("combobox", { name: "Column of A movable issue" })
    .selectOption({ label: "In review" });

  await expect(page.getByText("Moved to In review")).toBeVisible();
  await page.reload();
  await expect(column("In review")).toContainText("A movable issue");
});

test("puts the card back when GitHub rejects the move", async ({ page }) => {
  await openBoard(page, "e2e-move", MOVE_ROWS);
  const column = columnOf(page);

  await page
    .getByRole("combobox", { name: "Column of A stuck issue" })
    .selectOption({ label: "Done" });

  await expect(page.getByRole("alert")).toContainText(
    "e2e-move #2 stays in In progress.",
  );
  await expect(column("In progress")).toContainText("A stuck issue");
  await expect(column("Done")).not.toContainText("A stuck issue");
});
