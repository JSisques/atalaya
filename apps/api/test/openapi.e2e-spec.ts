// Checks `openapi.json` against the real answers. Needs the migrations applied.
import path from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import type { INestApplication } from "@nestjs/common";
import type { OpenAPIObject } from "@nestjs/swagger";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import { type Response } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeRepository, testGithub } from "./fake-github";
import { REDIRECT_URI, testProvider } from "./fake-provider";
import { signedIn, startApp } from "./start-app";

const file = path.resolve(__dirname, "../openapi.json");

/** Rejects also the fields that the document does not have. */
function closeObjects(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(closeObjects);
  if (typeof schema !== "object" || schema === null) return schema;
  const closed = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, closeObjects(value)]),
  );
  return "properties" in schema && typeof schema.properties === "object"
    ? { ...closed, additionalProperties: false }
    : closed;
}

describe("OpenAPI document (e2e)", () => {
  const ajv = new Ajv({ allErrors: true });
  addFormats.default(ajv);
  let app: INestApplication;
  let document: OpenAPIObject;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const http = () => user;

  function expectDocumented(
    response: Response,
    method: "get" | "post" | "put" | "patch" | "delete",
    route: string,
    status: number,
  ): void {
    expect(response.status).toBe(status);
    const documented = document.paths[route]?.[method]?.responses[status];
    const type = response.headers["content-type"]?.split(";")[0] ?? "";
    const schema =
      documented && "content" in documented
        ? documented.content?.[type]?.schema
        : undefined;
    expect(schema, `${method} ${route} ${status} ${type}`).toBeDefined();
    ajv.validate(closeObjects(schema) as object, response.body);
    expect(ajv.errors).toBeNull();
  }

  beforeAll(async () => {
    document = (await SwaggerParser.dereference(file)) as OpenAPIObject;
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("is valid", async () => {
    await expect(SwaggerParser.validate(file)).resolves.toBeDefined();
  });

  it("describes the session and its errors", async () => {
    const provider = await testProvider();
    const post = (endpoint: string) =>
      http()
        .post(`/v1/auth/${endpoint}`)
        .set("origin", new URL(REDIRECT_URI).origin);
    const route = (endpoint: string) => `/v1/auth/${endpoint}`;
    const refresh = () => post("refresh").set("cookie", "auth_refresh=openapi");

    const started = await post("authorization");
    expectDocumented(started, "post", route("authorization"), 200);
    const cookie = String(started.headers["set-cookie"]).split(";")[0]!;
    const { url } = started.body as { url: string };
    const signedInWith = await post("sign-in")
      .set("cookie", cookie)
      .send({
        code: provider.authorize(url),
        state: new URL(url).searchParams.get("state"),
      });
    expectDocumented(signedInWith, "post", route("sign-in"), 200);
    expectDocumented(await post("sign-in"), "post", route("sign-in"), 400);
    expectDocumented(await refresh(), "post", route("refresh"), 401);
    expectDocumented(
      await http().post("/v1/auth/refresh"),
      "post",
      route("refresh"),
      403,
    );
    provider.down = true;
    expectDocumented(await refresh(), "post", route("refresh"), 503);
    provider.down = false;
    provider.refreshTokens.add("openapi");
    expectDocumented(await refresh(), "post", route("refresh"), 200);
    expect(document.paths[route("sign-out")]?.post?.responses).toHaveProperty(
      "204",
    );
    await post("sign-out").expect(204);
  });

  it("describes the repositories and their errors", async () => {
    const github = await testGithub();
    const id = Math.floor(Math.random() * 1e12) + 1;
    github.repositories = [
      fakeRepository(id, "sample-app", "2026-01-02T03:04:05Z"),
      fakeRepository(id + 1, "sample-docs", null),
    ];
    const list = "/v1/repositories";
    const activation = "/v1/repositories/{id}/activation";
    const url = (repository: number | string) =>
      `/v1/repositories/${repository}/activation`;
    const nobody = await signedIn(app, { scope: "" });

    expectDocumented(await http().get(list), "get", list, 200);
    expectDocumented(await nobody.get(list), "get", list, 403);
    for (const method of ["put", "delete"] as const) {
      await http()[method](url(id)).expect(204);
      expect(document.paths[activation]?.[method]?.responses).toHaveProperty(
        "204",
      );
      expectDocumented(
        await http()[method](url("nope")),
        method,
        activation,
        400,
      );
      expectDocumented(await nobody[method](url(id)), method, activation, 403);
    }
    expectDocumented(await http().put(url(id + 2)), "put", activation, 404);
    github.down = true;
    expectDocumented(await http().get(list), "get", list, 503);
    expectDocumented(await http().put(url(id)), "put", activation, 503);
    github.down = false;
  });
});
