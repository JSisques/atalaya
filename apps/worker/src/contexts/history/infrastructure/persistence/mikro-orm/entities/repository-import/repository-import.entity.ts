import { defineEntity, p } from "@mikro-orm/core";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";

export const RepositoryImportEntity = defineEntity({
  name: "RepositoryImportEntity",
  properties: {
    id: p.uuid().primary(),
    externalId: p
      .string()
      .length(RepositoryImportExternalIdValueObject.MAX_LENGTH)
      .unique(),
    collection: p.string(),
    cursor: p.text().nullable(),
    postponedUntil: p.datetime().nullable(),
    completedAt: p.datetime().nullable(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
