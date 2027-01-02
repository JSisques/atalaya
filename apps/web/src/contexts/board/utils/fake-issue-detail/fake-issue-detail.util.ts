import type { BoardIssueDetailRestResponseDto } from "@/core/api/api.types";

/** An issue with nothing written, for the specs and the stories of `board`. */
export function fakeIssueDetail(
  changes: Partial<BoardIssueDetailRestResponseDto> = {},
): BoardIssueDetailRestResponseDto {
  return {
    id: "1",
    title: "Add Badge",
    description: "",
    author: "octocat",
    comments: [],
    commentCount: 0,
    ...changes,
  };
}
