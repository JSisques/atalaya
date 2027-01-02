import { defineEntity, p } from "@mikro-orm/core";

/**
 * The last move of each issue, which the board shows until the worker reads it:
 * `issue` is a table of the worker.
 */
export const IssueMoveEntity = defineEntity({
  name: "IssueMoveEntity",
  properties: {
    issueId: p.text().primary(),
    statusId: p.text(),
    statusName: p.text(),
    closedAt: p.datetime().nullable(),
    closeReason: p.text().nullable(),
    movedAt: p.datetime(),
    fromStatusId: p.text().nullable(),
    fromClosedAt: p.datetime().nullable(),
  },
});
