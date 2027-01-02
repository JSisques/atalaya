import { Buffer } from "node:buffer";
import { generateKeyPairSync } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

// Where `preview` of the web app listens, and where its proxy sends `/api`.
const WEB_URL = "http://localhost:4173";
const API_URL = "http://localhost:3000";
// The fake of `fake-github.ts`, which signs in and has the repositories.
const GITHUB_PORT = "4010";
const GITHUB_API_URL = `http://127.0.0.1:${GITHUB_PORT}`;
// The API asks for the key of a GitHub App: a new one, which no App has.
const GITHUB_APP_PRIVATE_KEY = Buffer.from(
  generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
    type: "pkcs1",
    format: "pem",
  }),
).toString("base64");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  use: { baseURL: WEB_URL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // The builds, and never a server that was already there: it could be the
  // development one.
  webServer: [
    {
      name: "github",
      command: "node fake-github.ts",
      url: `${GITHUB_API_URL}/app/installations`,
      env: { PORT: GITHUB_PORT },
      reuseExistingServer: false,
    },
    {
      name: "api",
      command:
        "docker compose -f ../api/docker-compose.yml up -d --wait && pnpm --filter @repo/api db:migrate && pnpm --filter @repo/worker db:migrate && pnpm --filter @repo/api start",
      url: `${API_URL}/health/live`,
      env: {
        DATABASE_URL: "postgres://atalaya:atalaya@localhost:5432/atalaya",
        // The migrations of the worker ask for it; they do not connect to Redis.
        REDIS_URL: "redis://localhost:6379",
        // All the tests are the same client.
        RATE_LIMIT: "10000",
        // The client of the GitHub App, and the owner of the fake.
        AUTH_CLIENT_ID: "atalaya-web",
        AUTH_CLIENT_SECRET: "local-secret",
        AUTH_OWNER_ID: "1",
        AUTH_REDIRECT_URI: `${WEB_URL}/auth/callback`,
        GITHUB_URL: GITHUB_API_URL,
        GITHUB_APP_ID: "1",
        GITHUB_APP_PRIVATE_KEY,
        GITHUB_API_URL,
      },
      reuseExistingServer: false,
      // The first time it downloads the image.
      timeout: 180_000,
    },
    {
      name: "web",
      command: "pnpm --filter @repo/web preview --strictPort",
      url: WEB_URL,
      reuseExistingServer: false,
    },
  ],
});
