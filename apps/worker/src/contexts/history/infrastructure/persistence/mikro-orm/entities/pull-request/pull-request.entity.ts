import { defineEntity, p } from "@mikro-orm/core";

/** The api reads this table too, in its `board` context. */
export const PullRequestEntity = defineEntity({
  name: "PullRequestEntity",
  properties: {
    id: p.text().primary(),
    repositoryId: p.text(),
    number: p.integer(),
    title: p.text(),
    url: p.text(),
    author: p.text().nullable(),
    openedAt: p.datetime(),
    draft: p.boolean(),
    baseBranch: p.text(),
    headBranch: p.text(),
    closedAt: p.datetime().nullable(),
    mergedAt: p.datetime().nullable(),
    // Known once it is merged.
    additions: p.integer().nullable(),
    deletions: p.integer().nullable(),
    milestone: p.text().nullable(),
    labels: p.array(),
    assignees: p.array(),
    referencedBy: p.array(),
  },
});
