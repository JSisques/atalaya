import { createPrivateKey, type KeyObject } from "node:crypto";

export interface IGithubConfig {
  appId: string;
  privateKey: KeyObject;
  /** With no slash at the end. */
  apiUrl: string;
  /** Of the pages, where people sign in. With no slash at the end. */
  url: string;
}

const LOOPBACK = /^(localhost|\[::1\]|127\.\d+\.\d+\.\d+)$/;

/** Without TLS, anyone on the way could read the credentials. */
function isProtected(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return (
    protocol === "https:" || (protocol === "http:" && LOOPBACK.test(hostname))
  );
}

function toUrl(name: string, value: string | undefined, byDefault: string) {
  const url = (value?.trim() || byDefault).replace(/\/+$/, "");
  if (!isProtected(url)) {
    throw new Error(
      `Invalid ${name}: expected an https:// URL, or http:// for a ` +
        "loopback host",
    );
  }
  return url;
}

function toPrivateKey(encoded: string): KeyObject | undefined {
  try {
    return createPrivateKey(Buffer.from(encoded, "base64").toString());
  } catch {
    return undefined;
  }
}

/**
 * Validates the GitHub App of the installation, so it fails at startup. Apart
 * from `loadConfig`: the migrations need no App. The errors never have the key.
 */
export function loadGithubConfig(
  env: Record<string, string | undefined>,
): IGithubConfig {
  const appId = env["GITHUB_APP_ID"]?.trim();
  if (!appId) {
    throw new Error(
      "Missing GITHUB_APP_ID: set it to the id of the GitHub App",
    );
  }
  const encoded = env["GITHUB_APP_PRIVATE_KEY"]?.trim();
  if (!encoded) {
    throw new Error(
      "Missing GITHUB_APP_PRIVATE_KEY: set it to the private key of the " +
        "GitHub App, in base64",
    );
  }
  const privateKey = toPrivateKey(encoded);
  if (privateKey?.asymmetricKeyType !== "rsa") {
    throw new Error(
      "Invalid GITHUB_APP_PRIVATE_KEY: expected a RSA private key in PEM, " +
        "in base64",
    );
  }
  return {
    appId,
    privateKey,
    apiUrl: toUrl(
      "GITHUB_API_URL",
      env["GITHUB_API_URL"],
      "https://api.github.com",
    ),
    url: toUrl("GITHUB_URL", env["GITHUB_URL"], "https://github.com"),
  };
}
