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
  /** The page of the provider to send the user to */
  url: string;
}

export interface AccessTokenResponseDto {
  accessToken: string;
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
