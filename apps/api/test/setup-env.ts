import { generateKeyPairSync } from "node:crypto";

// The e2e suite runs against the docker-compose PostgreSQL unless told otherwise.
process.env["DATABASE_URL"] ||=
  "postgres://atalaya:atalaya@localhost:5432/atalaya";
// The tests of the traces give it to the app that they start.
delete process.env["OTEL_EXPORTER_OTLP_ENDPOINT"];
// The tests that need metrics set their own token.
delete process.env["METRICS_TOKEN"];
// Authentication: the owner and the client of the GitHub App of the tests.
process.env["AUTH_OWNER_ID"] = "583231";
process.env["AUTH_CLIENT_ID"] = "atalaya-web";
// With the characters that a form has to encode.
process.env["AUTH_CLIENT_SECRET"] = "s3cret:+ /%&=";
process.env["AUTH_REDIRECT_URI"] = "http://localhost:5173/auth/callback";
process.env["MCP_TOKEN"] = "e2e-mcp-token";
// GitHub: `testGithub`, which `startApp` calls, gives the URLs of the tests.
// Until then, ones that nothing asks for. The key
// is a new one, and no key is in the repository.
process.env["GITHUB_APP_ID"] = "123456";
process.env["GITHUB_APP_PRIVATE_KEY"] = Buffer.from(
  generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
    type: "pkcs1",
    format: "pem",
  }),
).toString("base64");
process.env["GITHUB_API_URL"] = "http://127.0.0.1:1";
process.env["GITHUB_URL"] = "http://127.0.0.1:1";
