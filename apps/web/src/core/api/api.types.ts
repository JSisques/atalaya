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
