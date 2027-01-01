import { generateKeyPairSync } from "node:crypto";

// The e2e suite runs against the docker-compose PostgreSQL unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://atalaya:atalaya@localhost:5432/atalaya";
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
// The tests that need metrics set their own token.
delete process.env["METRICS_TOKEN"];
// Authentication: `testProvider`, which `startApp` calls, gives the issuer of the
// tests. Until then, one that nothing asks for.
process.env["AUTH_ISSUER"] = "http://127.0.0.1:1";
process.env["AUTH_AUDIENCE"] = "atalaya-api";
delete process.env["AUTH_PERMISSIONS_CLAIM"];
delete process.env["AUTH_TENANT_CLAIM"];
process.env["AUTH_CLIENT_ID"] = "atalaya-web";
process.env["AUTH_CLIENT_SECRET"] = "s3cret:+ /%";
process.env["AUTH_REDIRECT_URI"] = "http://localhost:5173/auth/callback";
delete process.env["AUTH_SCOPE"];
// GitHub: `testGithub`, which `startApp` calls, gives the URL of the tests. The
// key is a new one, and no key is in the repository.
process.env["GITHUB_APP_ID"] = "123456";
process.env["GITHUB_APP_PRIVATE_KEY"] = Buffer.from(
  generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
    type: "pkcs1",
    format: "pem",
  }),
).toString("base64");
process.env["GITHUB_API_URL"] = "http://127.0.0.1:1";
