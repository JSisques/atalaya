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

const ISSUES_ROWS = `
  insert into issue (id, repository_id, number, title, url, opened_at, status_id,
    status_name, labels, assignees, blocked_by, pull_requests, referenced_by)
  values ('900005/issue/1', '900005', 1, 'A locked issue',
    'https://github.example/acme/e2e-issues/issues/1', now(), '2', 'Backlog',
    '{}', '{}', '{}', '{}', '{}')
  on conflict (id) do nothing;
`;

// Of another run, as the fake GitHub counts from the start again.
const ISSUES_RESET = ["issue_creation", "issue_rename", "issue_move"]
  .map((table) => `delete from ${table} where issue_id like '900005/issue/%';`)
  .join("\n");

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
    started.getByRole("button", { name: "A started issue", exact: true }),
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

test("creates, edits, comments and closes an issue", async ({ page }) => {
  await openBoard(page, "e2e-issues", ISSUES_RESET + ISSUES_ROWS);
  const column = columnOf(page);

  await page.getByRole("button", { name: "New issue", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New issue" });
  await dialog.getByRole("combobox", { name: "Type" }).selectOption("Bug");
  await dialog.getByRole("textbox", { name: "Title" }).fill("A new issue");
  await dialog
    .getByRole("textbox", { name: "Description" })
    .fill("First line\n<b>Second</b> line");
  // Without a repository there is no issue.
  await dialog.getByRole("combobox", { name: "Repository" }).selectOption("");
  await dialog.getByRole("button", { name: "Create issue" }).click();
  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("combobox", { name: "Repository" })
    .selectOption("e2e-issues");
  await dialog.getByRole("button", { name: "Create issue" }).click();

  await expect(page.getByText("Issue created")).toBeVisible();
  await expect(dialog).toBeHidden();
  // From the API: the worker did not read GitHub.
  await page.reload();
  await expect(column("Backlog")).toContainText("A new issue");

  await page.getByRole("button", { name: "A new issue", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "A new issue" });
  await expect(panel).toContainText("<b>Second</b> line");
  await expect(panel).toContainText("Labels: bug");
  await panel.getByRole("button", { name: "Edit" }).click();
  await panel.getByRole("textbox", { name: "Title" }).fill("An edited issue");
  await panel.getByRole("textbox", { name: "Description" }).fill("Edited text");
  await panel.getByRole("button", { name: "Save" }).click();

  const edited = page.getByRole("dialog", { name: "An edited issue" });
  await expect(edited).toContainText("Edited text");
  await edited.getByRole("textbox", { name: "New comment" }).fill("A comment");
  await edited.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(edited.getByText("A comment", { exact: true })).toBeVisible();
  await expect(edited).toContainText("the-owner");
  await expect(
    edited.getByRole("textbox", { name: "New comment" }),
  ).toHaveValue("");

  await edited.getByRole("button", { name: "Close as completed" }).click();
  await expect(page.getByText("Moved to Done")).toBeVisible();
  await page.reload();
  await expect(column("Done")).toContainText("An edited issue");
});

test("keeps what was typed when GitHub rejects it", async ({ page }) => {
  await openBoard(page, "e2e-issues", ISSUES_ROWS);

  await page.getByRole("button", { name: "New issue", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "New issue" });
  const title = dialog.getByRole("textbox", { name: "Title" });
  const description = dialog.getByRole("textbox", { name: "Description" });
  await dialog
    .getByRole("combobox", { name: "Repository" })
    .selectOption("e2e-issues");
  await title.fill("A rejected issue");
  await description.fill("A long text");
  await dialog.getByRole("button", { name: "Create issue" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "GitHub does not allow this change.",
  );
  await expect(title).toHaveValue("A rejected issue");
  await expect(description).toHaveValue("A long text");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page
    .getByRole("button", { name: "A locked issue", exact: true })
    .click();
  const panel = page.getByRole("dialog", { name: "A locked issue" });
  const comment = panel.getByRole("textbox", { name: "New comment" });
  await comment.fill("A rejected comment");
  await panel.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(panel.getByRole("alert")).toBeVisible();
  await expect(comment).toHaveValue("A rejected comment");

  await panel.getByRole("button", { name: "Edit" }).click();
  const newTitle = panel.getByRole("textbox", { name: "Title" });
  await newTitle.fill("A rejected title");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByRole("alert").first()).toBeVisible();
  await expect(newTitle).toHaveValue("A rejected title");
});
