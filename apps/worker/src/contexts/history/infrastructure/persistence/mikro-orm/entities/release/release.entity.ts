import { defineEntity, p } from "@mikro-orm/core";

export const ReleaseEntity = defineEntity({
  name: "ReleaseEntity",
  properties: {
    id: p.text().primary(),
    repositoryId: p.text(),
    tag: p.text(),
    name: p.text().nullable(),
    prerelease: p.boolean(),
    url: p.text(),
    publishedAt: p.datetime(),
  },
});
