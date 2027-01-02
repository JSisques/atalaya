/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface AuthorizationResponseDto {
  /** The page of GitHub to send the user to */
  url: string;
}

export interface AccessTokenResponseDto {
  accessToken: string;
}

export interface RepositoryRestResponseDto {
  /** Its id in GitHub */
  id: string;
  name: string;
  /** @format uri */
  url: string;
  private: boolean;
  fork: boolean;
  /** @format date-time */
  pushedAt: string | null;
  active: boolean;
}

export interface RepositoryListRestResponseDto {
  items: RepositoryRestResponseDto[];
}

export interface BoardPullRequestRestResponseDto {
  /** The name of its repository */
  project: string;
  number: number;
  title: string;
  /** @format uri */
  url: string;
  state: "open" | "draft" | "merged" | "closed";
}

export interface BoardItemRestResponseDto {
  id: string;
  type: "issue" | "pull-request";
  /** The name of its repository */
  project: string;
  number: number;
  title: string;
  /** @format uri */
  url: string;
  column: "backlog" | "in-progress" | "in-review" | "done";
  status: string | null;
  closeReason: "completed" | "not-planned" | "duplicate" | null;
  draft: boolean;
  pullRequests: BoardPullRequestRestResponseDto[];
}

export interface BoardListRestResponseDto {
  items: BoardItemRestResponseDto[];
}

export interface BoardIssueCreatedRestResponseDto {
  /** The one of its card */
  id: string;
  /** The name of its repository */
  project: string;
  number: number;
}

export interface BoardIssueCommentRestResponseDto {
  id: string;
  /** Null for a deleted account */
  author: string | null;
  body: string;
  /** @format date-time */
  createdAt: string;
}

export interface BoardIssueDetailRestResponseDto {
  id: string;
  title: string;
  /** Empty when the issue has none */
  description: string;
  /** Null for a deleted account */
  author: string | null;
  /** The last 100, oldest first */
  comments: BoardIssueCommentRestResponseDto[];
  /** How many it has in GitHub */
  commentCount: number;
}

export interface ProjectReleaseRestResponseDto {
  tag: string;
  name: string | null;
  prerelease: boolean;
  /** @format uri */
  url: string;
  /** @format date-time */
  publishedAt: string;
}

export interface ProjectTagRestResponseDto {
  name: string;
  /** @format uri */
  url: string;
  /** @format date-time */
  taggedAt: string;
}

export interface ProjectRestResponseDto {
  id: string;
  name: string;
  /** @format uri */
  url: string;
  /** The newest full release; else the newest prerelease; else the newest tag */
  currentVersion: {
    tag: string;
    /** @format uri */
    url: string;
    /** @format date-time */
    date: string;
  } | null;
  /** Newest first */
  releases: ProjectReleaseRestResponseDto[];
  /** Newest first */
  tags: ProjectTagRestResponseDto[];
}

export interface ProjectListRestResponseDto {
  items: ProjectRestResponseDto[];
}

export interface RequestIssue {
  detail: string;
  /** Where it is in the body */
  pointer?: string;
  /** Its name in the query */
  parameter?: string;
  code?: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  code: string;
  errors?: RequestIssue[];
}

export interface SessionControllerSignInV1Payload {
  /** @minLength 1 */
  code: string;
  /** @minLength 1 */
  state: string;
}

export interface BoardItemControllerMoveV1Payload {
  id: string;
  column: "backlog" | "in-progress" | "in-review" | "done";
}

export interface BoardIssueControllerCreateV1Payload {
  repositoryId: string;
  type: "feature" | "bug";
  title: string;
  description: string;
}

export interface BoardIssueControllerEditV1Payload {
  id: string;
  title?: string;
  description?: string;
}

export interface BoardIssueControllerCommentV1Payload {
  id: string;
  body: string;
}
