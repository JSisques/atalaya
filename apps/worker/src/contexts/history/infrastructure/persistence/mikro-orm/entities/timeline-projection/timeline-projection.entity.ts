import { defineEntity, p } from "@mikro-orm/core";

/**
 * A single row, with how far the log is projected. Deleting it builds the
 * projections again.
 */
export const TimelineProjectionEntity = defineEntity({
  name: "TimelineProjectionEntity",
  properties: {
    id: p.integer().primary().autoincrement(false),
    position: p.bigint("number"),
  },
});
