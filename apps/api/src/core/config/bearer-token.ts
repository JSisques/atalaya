/**
 * Resolves an optional bearer token from the value of the environment variable
 * `name`. An unset or blank one gives none. Anything that is not a bearer token
 * (RFC 6750) fails, with an error that never has it.
 */
export function resolveBearerToken(
  name: string,
  value: string | undefined,
): string | undefined {
  const token = value?.trim();
  if (!token) {
    return undefined;
  }
  if (!/^[\w.~+/-]+=*$/.test(token)) {
    throw new Error(
      `Invalid ${name}: expected only letters, digits and -._~+/=`,
    );
  }
  return token;
}
