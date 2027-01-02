import { defineEntity, p } from "@mikro-orm/core";

/**
 * The issues made from the board, which it shows until the worker reads them:
 * `issue` is a table of the worker.
 */
export const IssueCreationEntity = defineEntity({
  name: "IssueCreationEntity",
  properties: {
    issueId: p.text().primary(),
    repositoryId: p.text(),
    number: p.integer(),
    title: p.text(),
    url: p.text(),
    openedAt: p.datetime(),
    statusId: p.text().nullable(),
    statusName: p.text().nullable(),
    createdAt: p.datetime(),
  },
});
