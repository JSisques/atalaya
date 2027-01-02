import type {
  BoardIssueControllerCommentV1Payload,
  BoardIssueCreatedRestResponseDto,
  BoardIssueControllerCreateV1Payload,
  BoardIssueDetailRestResponseDto,
  BoardIssueControllerEditV1Payload,
} from "@/core/api/api.types";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { httpClient } from "@/core/dependencies/http-client";

/** Creates an issue in GitHub. It is not idempotent: never repeat it alone. */
export function createBoardIssue(
  { http = httpClient }: Pick<IDependencies, "http">,
  body: BoardIssueControllerCreateV1Payload,
): Promise<BoardIssueCreatedRestResponseDto> {
  return http.post<BoardIssueCreatedRestResponseDto>("/v1/board/issues", {
    body,
  });
}

/** What the card does not have, read from GitHub. `id` is the one of the card. */
export function findBoardIssue(
  { http = httpClient }: Pick<IDependencies, "http">,
  id: string,
  signal: AbortSignal,
): Promise<BoardIssueDetailRestResponseDto> {
  // The id has slashes, so it goes in the query.
  return http.get<BoardIssueDetailRestResponseDto>(
    `/v1/board/issues/detail?id=${encodeURIComponent(id)}`,
    { signal },
  );
}

/** Writes the title, the description or both. */
export function editBoardIssue(
  { http = httpClient }: Pick<IDependencies, "http">,
  body: BoardIssueControllerEditV1Payload,
): Promise<void> {
  return http.patch<void>("/v1/board/issues", { body });
}

/** Writes a comment. It is not idempotent: never repeat it alone. */
export function commentBoardIssue(
  { http = httpClient }: Pick<IDependencies, "http">,
  body: BoardIssueControllerCommentV1Payload,
): Promise<void> {
  return http.post<void>("/v1/board/comments", { body });
}
