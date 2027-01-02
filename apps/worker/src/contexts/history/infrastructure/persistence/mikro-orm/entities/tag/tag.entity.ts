import { defineEntity, p } from "@mikro-orm/core";

export const TagEntity = defineEntity({
  name: "TagEntity",
  properties: {
    id: p.text().primary(),
    repositoryId: p.text(),
    name: p.text(),
    sha: p.text(),
    taggedAt: p.datetime(),
  },
});
