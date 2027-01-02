import { defineEntity, p } from "@mikro-orm/core";

/** The user token that GitHub gave to the owner, to write as them. Encrypted. */
export const GithubTokenEntity = defineEntity({
  name: "GithubTokenEntity",
  properties: {
    // The GitHub account.
    userId: p.string().length(20).primary(),
    accessToken: p.text(),
    // Null when the App has expiration of user tokens off, as `expiresAt`.
    refreshToken: p.text().nullable(),
    expiresAt: p.datetime().nullable(),
  },
});
