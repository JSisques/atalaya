import type { Meta } from "@storybook/react-vite";
import { ProjectTable } from "./project-table.component";

export default { component: ProjectTable } satisfies Meta<typeof ProjectTable>;

export function Default() {
  const url = "https://github.example/acme/api";
  const date = "2026-01-02T03:04:05.000Z";
  const version = { tag: "v1.1.0-rc.1", url: `${url}/releases/v1.1.0-rc.1` };

  return (
    <ProjectTable
      projects={[
        {
          id: "1",
          name: "api",
          url,
          currentVersion: { ...version, date },
          releases: [
            { ...version, name: null, prerelease: true, publishedAt: date },
          ],
          tags: [{ name: version.tag, url: version.url, taggedAt: date }],
        },
        {
          id: "2",
          name: "docs",
          url,
          currentVersion: null,
          releases: [],
          tags: [],
        },
      ]}
    />
  );
}
