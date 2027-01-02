import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { AuthenticationModule } from "@/core/auth/authentication.module";
import { AccountNotAllowedException } from "./account-not-allowed.exception";
import { GithubSignIn } from "./github-sign-in";
import { ProviderUnavailableException } from "./provider-unavailable.exception";
import { SessionController } from "./session.controller";
import { SessionCookies } from "./session-cookies";
import { SessionEntity } from "./session.entity";
import { SessionStore } from "./session-store";
import { WebOriginGuard } from "./web-origin.guard";

const CORE_MODULES = [
  AuthenticationModule,
  HttpErrorsModule.forFeature({
    [AccountNotAllowedException.CODE]: 403,
    [ProviderUnavailableException.CODE]: 503,
  }),
  MikroOrmModule.forFeature([SessionEntity]),
];

const REST_CONTROLLERS = [SessionController];
const REST_PROVIDERS = [
  GithubSignIn,
  SessionCookies,
  SessionStore,
  WebOriginGuard,
];

/** Signs the owner in and out of the web app, over REST. */
@Module({
  imports: [...CORE_MODULES],
  controllers: [...REST_CONTROLLERS],
  providers: [...REST_PROVIDERS],
})
export class SessionModule {}
