import { UnauthenticatedException } from "@jsisques/ddd-kit/transport";
import { Public } from "@jsisques/nestjs-kit/auth";
import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  Inject,
  Post,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiNoContentResponse, ApiOkResponse } from "@nestjs/swagger";
import type { z } from "zod";
import { AccessTokens } from "@/core/auth/access-tokens";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { AccountNotAllowedException } from "./account-not-allowed.exception";
import { AccessTokenResponseDto } from "./dtos/access-token.response.dto";
import { AuthorizationResponseDto } from "./dtos/authorization.response.dto";
import { signInRequestSchema } from "./dtos/sign-in.request.dto";
import { GithubSignIn } from "./github-sign-in";
import { GithubTokenStore } from "./github-token-store";
import { type ICookieResponse, SessionCookies } from "./session-cookies";
import { SessionStore } from "./session-store";
import { WebOriginGuard } from "./web-origin.guard";

/** The session of the web app. Who calls has no access token yet. */
@Public()
@UseGuards(WebOriginGuard)
@Controller("auth")
export class SessionController {
  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
    private readonly github: GithubSignIn,
    private readonly sessions: SessionStore,
    private readonly tokens: AccessTokens,
    private readonly cookies: SessionCookies,
    private readonly githubTokens: GithubTokenStore,
  ) {}

  @Post("authorization")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AuthorizationResponseDto })
  @ApiProblems(400, 403, 413, 415)
  authorization(
    @Res({ passthrough: true }) response: ICookieResponse,
  ): AuthorizationResponseDto {
    const { url, transaction } = this.github.start();
    this.cookies.keepTransaction(response, transaction);
    return { url };
  }

  @Post("sign-in")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async signIn(
    @Body({ schema: signInRequestSchema })
    { code, state }: z.infer<typeof signInRequestSchema>,
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<AccessTokenResponseDto> {
    const transaction = this.cookies.transaction(cookie);
    if (transaction?.state !== state) throw new UnauthenticatedException();
    const { userId, token } = await this.github.identify(code, transaction);
    this.cookies.forgetTransaction(response);
    if (userId !== this.config.ownerId) throw new AccountNotAllowedException();
    const before = this.cookies.refreshToken(cookie);
    if (before) await this.sessions.close(before);
    this.cookies.keepRefreshToken(response, await this.sessions.open());
    // After the session that it replaces is closed, which forgets it.
    await this.githubTokens.keep(token);
    return { accessToken: await this.tokens.sign() };
  }

  @Post("refresh")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ type: AccessTokenResponseDto })
  @ApiProblems(400, 401, 403, 413, 415)
  async refresh(
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<AccessTokenResponseDto> {
    const token = this.cookies.refreshToken(cookie);
    if (!token || !(await this.sessions.renew(token))) {
      this.cookies.forgetRefreshToken(response);
      throw new UnauthenticatedException();
    }
    // The browser counts the days from now too.
    this.cookies.keepRefreshToken(response, token);
    return { accessToken: await this.tokens.sign() };
  }

  @Post("sign-out")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 403, 413, 415)
  async signOut(
    @Headers("cookie") cookie: string | undefined,
    @Res({ passthrough: true }) response: ICookieResponse,
  ): Promise<void> {
    const token = this.cookies.refreshToken(cookie);
    this.cookies.forgetRefreshToken(response);
    if (token) await this.sessions.close(token);
  }
}
