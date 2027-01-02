import { expect, test } from "@playwright/test";
import { activate, store } from "./repositories.js";
import { signIn } from "./session.js";

// The tables of the worker, which does not run here: the rows that it would
// write for `e2e-projects`, whose id is the one of the fake GitHub.
const REPOSITORY = "900006";
const URL = "https://github.example/acme/e2e-projects";
const release = (tag: string, date: string) => `
  insert into release (id, repository_id, tag, name, prerelease, url,
    published_at)
  values ('e2e-projects-${tag}', '${REPOSITORY}', '${tag}', null, false,
    '${URL}/releases/tag/${tag}', '${date}')
  on conflict (id) do nothing;
`;
// Without the release that the test adds later, which another run left.
const ROWS = `
  delete from release where id = 'e2e-projects-v1.1.0';
  ${release("v1.0.0", "2020-05-01T12:00:00Z")}
  insert into tag (id, repository_id, name, sha, tagged_at)
  values ('e2e-projects-tag', '${REPOSITORY}', 'v0.9.0', 'abc123',
    '2020-04-01T12:00:00Z')
  on conflict (id) do nothing;
`;

test("shows the versions of a project, and a new release", async ({ page }) => {
  store(ROWS);
  await page.goto("/");
  await signIn(page);
  await activate(page, "e2e-projects");
  await page.getByRole("link", { name: "Projects", exact: true }).click();

  const row = page.getByRole("row", { name: /^e2e-projects/ });
  await expect(row.getByRole("link", { name: "v1.0.0" })).toHaveAttribute(
    "href",
    `${URL}/releases/tag/v1.0.0`,
  );
  await page.getByRole("button", { name: "e2e-projects" }).click();
  const releases = page.getByRole("region", {
    name: "Releases of e2e-projects",
  });
  await expect(releases.getByRole("link")).toHaveText(["v1.0.0"]);
  await expect(
    page
      .getByRole("region", { name: "Tags of e2e-projects" })
      .getByRole("link", { name: "v0.9.0" }),
  ).toBeVisible();

  store(release("v1.1.0", "2020-06-01T12:00:00Z"));
  await page.reload();

  await expect(row.getByRole("link", { name: "v1.1.0" })).toBeVisible();
  await page.getByRole("button", { name: "e2e-projects" }).click();
  await expect(releases.getByRole("link")).toHaveText(["v1.1.0", "v1.0.0"]);
});
