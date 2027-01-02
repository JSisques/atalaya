import { defineEntity, p } from "@mikro-orm/core";

/**
 * The last new title of each issue, which the board shows until the worker reads
 * it: `issue` is a table of the worker.
 */
export const IssueRenameEntity = defineEntity({
  name: "IssueRenameEntity",
  properties: {
    issueId: p.text().primary(),
    title: p.text(),
    fromTitle: p.text(),
    renamedAt: p.datetime(),
  },
});
