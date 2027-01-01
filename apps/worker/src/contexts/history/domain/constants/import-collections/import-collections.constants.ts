/** What the import of a repository reads, in this order. */
export const IMPORT_COLLECTIONS = [
  "issues",
  "pull-requests",
  "commits",
  "releases",
  "tags",
] as const;

export type IImportCollection = (typeof IMPORT_COLLECTIONS)[number];
