import { StringValueObject } from "@jsisques/ddd-kit/domain";
import type { IGithubSubject } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";

/** `<repositoryId>/<type>/<id>`. The name of a tag can have slashes. */
export class TimelineIdValueObject extends StringValueObject {
  declare protected readonly brand: typeof TimelineIdValueObject;

  constructor(value: string) {
    super(value, {
      pattern: /^[^/]+\/(issue|pull-request|commit|release|tag)\/.+$/,
    });
  }

  static of({ repositoryId, type, id }: IGithubSubject): TimelineIdValueObject {
    return new TimelineIdValueObject(`${repositoryId}/${type}/${id}`);
  }
}
