import { Command } from "@jsisques/ddd-kit/application";
import type { IRepositoryImportAdvanceResult } from "./repository-import-advance.result";

/** Reads one page of the history that is pending. */
export class RepositoryImportAdvanceCommand extends Command<IRepositoryImportAdvanceResult> {}
