import { createPrivateKey, type KeyObject } from "node:crypto";

export interface IGithubConfig {
  appId: string;
  privateKey: KeyObject;
  /** With no slash at the end. */
  apiUrl: string;
}

const LOOPBACK = /^(localhost|\[::1\]|127\.\d+\.\d+\.\d+)$/;

/** Without TLS, anyone on the way could give the app keys of their own. */
function isProtected(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return (
    protocol === "https:" || (protocol === "http:" && LOOPBACK.test(hostname))
  );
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
  const apiUrl = (
    env["GITHUB_API_URL"]?.trim() || "https://api.github.com"
  ).replace(/\/+$/, "");
  if (!isProtected(apiUrl)) {
    throw new Error(
      "Invalid GITHUB_API_URL: expected an https:// URL, or http:// for a " +
        "loopback host",
    );
  }
  return { appId, privateKey, apiUrl };
}
