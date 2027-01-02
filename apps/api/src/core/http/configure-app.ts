import type { NestExpressApplication } from "@nestjs/platform-express";
import helmet from "helmet";
import { APP_CONFIG_TOKEN } from "@/core/config/app-config-token.constants";
import type { IAppConfig } from "@/core/config/load-config";
import { drainConnections } from "@/core/http/drain-connections";
import { REST_VERSIONING } from "@/core/http/rest-versioning.constants";

/** The HTTP setup that `main.ts` and the e2e tests share. */
export function configureApp(app: NestExpressApplication): void {
  // Only they can say the address of the client, in `X-Forwarded-For`.
  const { trustedProxies } = app.get<IAppConfig>(APP_CONFIG_TOKEN);
  app.set("trust proxy", trustedProxies);

  drainConnections(app);

  app.use(helmet());

  // The longest text of an issue, 65536 characters, escaped in JSON. The
  // default, 100kb, would answer 413 to it.
  app.useBodyParser("json", { limit: "512kb" });

  app.enableVersioning(REST_VERSIONING);
}
