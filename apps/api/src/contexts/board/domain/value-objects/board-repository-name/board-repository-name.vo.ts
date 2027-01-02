import { StringValueObject } from "@jsisques/ddd-kit/domain";
import { BoardRepositoryAmbiguousException } from "@/contexts/board/domain/exceptions/board-repository-ambiguous/board-repository-ambiguous.exception";
import { BoardRepositoryNotFoundException } from "@/contexts/board/domain/exceptions/board-repository-not-found/board-repository-not-found.exception";
import type { IBoardRepository } from "@/contexts/board/domain/interfaces/board-repository/board-repository.interface";

/** In lower case, without spaces or separators. GitHub only has ASCII names. */
const wordsOf = (name: string) => name.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const compact = (name: string) => wordsOf(name).join("");

/** The name of a repository, which can be approximate. */
export class BoardRepositoryNameValueObject extends StringValueObject {
  declare protected readonly brand: typeof BoardRepositoryNameValueObject;

  constructor(value: string) {
    // Some text, without the NUL characters.
    super(value, { pattern: /^[^\0]*[^\s\0][^\0]*$/ });
  }

  /**
   * The active one with the same name, in any case; else with the same letters,
   * whatever its separators; else with every word. An inactive one with the same
   * name or letters is the one that was meant, so no other is given instead.
   */
  findIn(repositories: IBoardRepository[]): IBoardRepository {
    const name = this.value;
    const asked = name.trim().toLowerCase();
    const words = wordsOf(name);
    const matchers = [
      (candidate: string) => candidate.toLowerCase() === asked,
      (candidate: string) => compact(candidate) === words.join(""),
      (candidate: string) =>
        words.every((word) => compact(candidate).includes(word)),
    ];
    // A name with no letters would match them all.
    for (const matches of words.length > 0 ? matchers : []) {
      const found = repositories.filter((repository) =>
        matches(repository.name),
      );
      if (found.length === 0) continue;
      const active = found.filter((repository) => repository.active);
      if (active.length === 1) return active[0]!;
      if (active.length > 1) {
        throw new BoardRepositoryAmbiguousException({
          name,
          candidates: active.map((repository) => repository.name),
        });
      }
      break;
    }
    throw new BoardRepositoryNotFoundException({ repository: name });
  }
}
