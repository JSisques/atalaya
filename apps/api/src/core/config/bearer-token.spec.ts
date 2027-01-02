import { describe, expect, it } from "vitest";
import { resolveBearerToken } from "./bearer-token";

describe("resolveBearerToken", () => {
  it.each([undefined, "", "   "])("has no token when it is %j", (value) => {
    expect(resolveBearerToken("METRICS_TOKEN", value)).toBeUndefined();
  });

  it.each(["s3cret-token", " s3cret-token\n"])("reads %j", (value) => {
    expect(resolveBearerToken("METRICS_TOKEN", value)).toBe("s3cret-token");
  });

  it.each(["two words", "line\nbreak", "contraseña", "quo'te"])(
    "rejects %j without echoing it",
    (value) => {
      expect(() => resolveBearerToken("METRICS_TOKEN", value)).toThrow(
        /^Invalid METRICS_TOKEN: expected only letters, digits and -._~\+\/=$/,
      );
    },
  );
});
