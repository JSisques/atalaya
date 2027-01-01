import type { IImportCollection } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";

export const GITHUB_HISTORY_PORT_TOKEN = Symbol("GITHUB_HISTORY_PORT_TOKEN");

export interface IGithubHistoryPortInput {
  /** The numeric id of the repository in GitHub, as text. */
  repositoryId: string;
  collection: IImportCollection;
  /** The `nextCursor` of the page before, or null for the first one. */
  cursor: string | null;
}

export interface IGithubHistoryPortResult {
  facts: IGithubFact[];
  /** Null on the last page. */
  nextCursor: string | null;
}

/** The history of a repository in GitHub. */
export interface IGithubHistoryPort {
  readPage(input: IGithubHistoryPortInput): Promise<IGithubHistoryPortResult>;
}
