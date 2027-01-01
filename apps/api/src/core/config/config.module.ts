import { Global, Module } from "@nestjs/common";
import { APP_CONFIG_TOKEN } from "./app-config-token.constants";
import { GITHUB_CONFIG_TOKEN } from "./github-config-token.constants";
import { loadGithubConfig } from "./github-config";
import { loadConfig } from "./load-config";

const CORE_PROVIDERS = [
  { provide: APP_CONFIG_TOKEN, useFactory: () => loadConfig(process.env) },
  {
    provide: GITHUB_CONFIG_TOKEN,
    useFactory: () => loadGithubConfig(process.env),
  },
];

const EXPORTS = [APP_CONFIG_TOKEN, GITHUB_CONFIG_TOKEN];

@Global()
@Module({
  providers: [...CORE_PROVIDERS],
  exports: [...EXPORTS],
})
export class ConfigModule {}
