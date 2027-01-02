import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";

/**
 * Lets in only the pages of the web app, so no other site can use the cookies of
 * a user (CSRF). Browsers send `Origin` in every `POST`.
 */
@Injectable()
export class WebOriginGuard implements CanActivate {
  private readonly origin: string;

  constructor(@Inject(AUTH_CONFIG_TOKEN) config: IAuthConfig) {
    this.origin = new URL(config.redirectUri).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const { headers } = context
      .switchToHttp()
      .getRequest<{ headers: { origin?: string } }>();
    if (headers.origin !== this.origin) {
      throw new ForbiddenException("Origin not allowed");
    }
    return true;
  }
}
