import type { IHttpClient } from "@jsisques/react-kit/http";
import { describe, expect, it, vi } from "vitest";
import {
  commentBoardIssue,
  createBoardIssue,
  editBoardIssue,
  findBoardIssue,
} from "./board-issue.rest";

const client = () => {
  const http = { get: vi.fn(), post: vi.fn(), patch: vi.fn() };
  return { http, dependencies: { http: http as unknown as IHttpClient } };
};

describe("board issue rest", () => {
  it("creates an issue", async () => {
    const { http, dependencies } = client();
    const body = {
      repositoryId: "7",
      type: "bug" as const,
      title: "Broken",
      description: " as typed\n",
    };

    await createBoardIssue(dependencies, body);

    expect(http.post).toHaveBeenCalledExactlyOnceWith("/v1/board/issues", {
      body,
    });
  });

  it("reads the detail, with the id of the card in the query", async () => {
    const { http, dependencies } = client();
    const { signal } = new AbortController();

    await findBoardIssue(dependencies, "7/issue/3", signal);

    expect(http.get).toHaveBeenCalledExactlyOnceWith(
      "/v1/board/issues/detail?id=7%2Fissue%2F3",
      { signal },
    );
  });

  it("edits only the fields that it gets", async () => {
    const { http, dependencies } = client();

    await editBoardIssue(dependencies, { id: "7/issue/3", description: "" });

    expect(http.patch).toHaveBeenCalledExactlyOnceWith("/v1/board/issues", {
      body: { id: "7/issue/3", description: "" },
    });
  });

  it("writes a comment", async () => {
    const { http, dependencies } = client();

    await commentBoardIssue(dependencies, { id: "7/issue/3", body: "Done" });

    expect(http.post).toHaveBeenCalledExactlyOnceWith("/v1/board/comments", {
      body: { id: "7/issue/3", body: "Done" },
    });
  });
});
