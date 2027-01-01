import { generateKeyPairSync } from "node:crypto";
import { Redis } from "ioredis";
import { beforeAll } from "vitest";
import { WORKER_NAME } from "../src/core/worker/worker-name.constants";

// The e2e suite runs against the docker-compose services unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://atalaya:atalaya@localhost:5432/atalaya";
// Always database 15 of Redis: the suite deletes queues, and the default one has
// the jobs of `pnpm dev`.
const redisUrl = new URL(process.env["REDIS_URL"] || "redis://localhost:6379");
redisUrl.pathname = "/15";
process.env["REDIS_URL"] = redisUrl.href;
// The dates of the schedules that an earlier run left would fail the readiness.
beforeAll(async () => {
  const redis = new Redis(redisUrl.href);
  await redis.del(`${WORKER_NAME}:schedules`);
  redis.disconnect();
});
delete process.env["WORKER_PORT"];
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
// GitHub: the URL is one where nothing listens, until a test starts its own. The
// key is a new one, and no key is in the repository.
process.env["GITHUB_APP_ID"] = "123456";
process.env["GITHUB_APP_PRIVATE_KEY"] = Buffer.from(
  generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
    type: "pkcs1",
    format: "pem",
  }),
).toString("base64");
process.env["GITHUB_API_URL"] = "http://127.0.0.1:1";
