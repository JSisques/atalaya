export class ProjectReleaseMcpResponseDto {
  tag!: string;
  name!: string | null;
  prerelease!: boolean;
  url!: string;
  publishedAt!: string;
}
