import { defineEntity, p } from "@mikro-orm/core";

/** A browser where the owner signed in. */
export const SessionEntity = defineEntity({
  name: "SessionEntity",
  properties: {
    // The token itself is only in the cookie.
    tokenHash: p.string().length(64).primary(),
    // The GitHub account. Its sessions end when it is no longer the owner.
    userId: p.string().length(20),
    expiresAt: p.datetime(),
  },
});
