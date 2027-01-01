import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

const JSON_TYPE = "application/json";
const MCP_ACCEPT = "application/json, text/event-stream";
const MCP_PING = { jsonrpc: "2.0", id: 1, method: "ping" };

type Http = ReturnType<typeof request>;

let token: string;

const ANSWERS: [string, number, (http: Http) => request.Test][] = [
  ["health", 200, (http) => http.get("/health/live")],
  ["an unknown route", 404, (http) => http.get("/missing")],
  [
    "a body that is not JSON",
    400,
    (http) => http.post("/missing").type(JSON_TYPE).send("{"),
  ],
  [
    "MCP",
    200,
    (http) =>
      http
        .post("/mcp")
        .auth(token, { type: "bearer" })
        .set("accept", MCP_ACCEPT)
        .send(MCP_PING),
  ],
  [
    "an error of MCP",
    403,
    (http) =>
      http
        .post("/mcp")
        .set("accept", MCP_ACCEPT)
        .set("origin", "https://other.example")
        .send(MCP_PING),
  ],
];

describe("Security headers (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
    token = await accessToken();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(ANSWERS)("%s (%i) has them", async (_name, status, send) => {
    const { headers } = await send(request(app.getHttpServer())).expect(status);

    expect(headers).toMatchObject({
      "content-security-policy": expect.stringContaining("default-src 'self'"),
      "cross-origin-resource-policy": "same-origin",
      "strict-transport-security": expect.any(String),
      "x-content-type-options": "nosniff",
      "x-frame-options": "SAMEORIGIN",
    });
    expect(headers).not.toHaveProperty("x-powered-by");
  });

  it("does not let a page of another domain read the answers", async () => {
    const http = request(app.getHttpServer());
    const origin = "https://other.example";

    const answer = await http.get("/health/live").set("origin", origin);
    const preflight = await http
      .options("/health/live")
      .set("origin", origin)
      .set("access-control-request-method", "POST")
      .set("access-control-request-headers", "content-type");

    for (const { headers } of [answer, preflight]) {
      expect(headers).not.toHaveProperty("access-control-allow-origin");
    }
  });
});
