import type { IProjectRelease } from "@/contexts/projects/domain/interfaces/project-release/project-release.interface";
import type { IProjectTag } from "@/contexts/projects/domain/interfaces/project-tag/project-tag.interface";

export interface IProjectViewModelProps {
  id: string;
  name: string;
  url: string;
  releases: IProjectRelease[];
  tags: IProjectTag[];
}

/** The higher name first, with its numbers compared as numbers. */
const higherFirst = (a: string, b: string): number => {
  // `v1.0.0-rc.1` comes before `v1.0.0`, so it is the lower one.
  if (a.startsWith(`${b}-`)) return 1;
  if (b.startsWith(`${a}-`)) return -1;
  return b.localeCompare(a, "en", { numeric: true });
};

/** An active repository, with its versions. */
export class ProjectViewModel {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  /** Newest first. */
  readonly releases: Omit<IProjectRelease, "repositoryId">[];
  /** Newest first. */
  readonly tags: { name: string; url: string; taggedAt: Date }[];

  constructor(props: IProjectViewModelProps) {
    this.id = props.id;
    this.name = props.name;
    this.url = props.url;
    this.releases = props.releases
      .map(({ tag, name, prerelease, url, publishedAt }) => ({
        tag,
        name,
        prerelease,
        url,
        publishedAt,
      }))
      .sort(
        (a, b) =>
          b.publishedAt.getTime() - a.publishedAt.getTime() ||
          higherFirst(a.tag, b.tag),
      );
    this.tags = props.tags
      .map(({ name, taggedAt }) => ({
        name,
        // GitHub has this page for a tag with no release too.
        url: `${props.url}/releases/tag/${encodeURIComponent(name)}`,
        taggedAt,
      }))
      .sort(
        (a, b) =>
          b.taggedAt.getTime() - a.taggedAt.getTime() ||
          higherFirst(a.name, b.name),
      );
  }

  /**
   * The newest full release; else the newest prerelease; else, with no
   * release, the newest tag.
   */
  get currentVersion(): { tag: string; url: string; date: Date } | null {
    const release =
      this.releases.find(({ prerelease }) => !prerelease) ?? this.releases[0];
    if (release) {
      const { tag, url, publishedAt } = release;
      return { tag, url, date: publishedAt };
    }
    const [tag] = this.tags;
    return tag ? { tag: tag.name, url: tag.url, date: tag.taggedAt } : null;
  }
}
