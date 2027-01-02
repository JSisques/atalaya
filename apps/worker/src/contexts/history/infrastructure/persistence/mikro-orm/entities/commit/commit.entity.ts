import { defineEntity, p } from "@mikro-orm/core";

export const CommitEntity = defineEntity({
  name: "CommitEntity",
  properties: {
    id: p.text().primary(),
    repositoryId: p.text(),
    sha: p.text(),
    author: p.text().nullable(),
    authorType: p.text().nullable(),
    authorName: p.text().nullable(),
    committedAt: p.datetime(),
    parents: p.integer(),
    additions: p.integer(),
    deletions: p.integer(),
  },
});
