import { HttpErrorsModule } from "@jsisques/nestjs-kit/http";
import { Module } from "@nestjs/common";
import { GithubApp } from "./github-app";

const CORE_MODULES = [
  // The status of each exception, for all the transports.
  HttpErrorsModule.forFeature({
    GITHUB_APP_NOT_CONNECTED: 503,
    GITHUB_UNAVAILABLE: 503,
  }),
];

const CORE_PROVIDERS = [GithubApp];

// For the adapters that call GitHub as the App.
const EXPORTS = [GithubApp];

/** Gives the GitHub App. */
@Module({
  imports: [...CORE_MODULES],
  providers: [...CORE_PROVIDERS],
  exports: [...EXPORTS],
})
export class GithubAppModule {}
