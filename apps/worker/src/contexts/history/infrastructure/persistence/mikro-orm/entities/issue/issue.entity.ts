import { defineEntity, p } from "@mikro-orm/core";

/**
 * The projection of an issue: one row for each timeline, with its id. The api
 * reads this table too, in its `board` context.
 */
export const IssueEntity = defineEntity({
  name: "IssueEntity",
  properties: {
    id: p.text().primary(),
    repositoryId: p.text(),
    number: p.integer(),
    title: p.text(),
    url: p.text(),
    author: p.text().nullable(),
    openedAt: p.datetime(),
    closedAt: p.datetime().nullable(),
    closeReason: p.text().nullable(),
    statusId: p.text().nullable(),
    statusName: p.text().nullable(),
    milestone: p.text().nullable(),
    labels: p.array(),
    assignees: p.array(),
    // These are ids of timelines, which may not have a row.
    parent: p.text().nullable(),
    blockedBy: p.array(),
    pullRequests: p.array(),
    referencedBy: p.array(),
  },
});
