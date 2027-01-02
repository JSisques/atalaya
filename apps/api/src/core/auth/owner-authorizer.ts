import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { Inject, Injectable } from "@nestjs/common";
import { AUTH_CONFIG_TOKEN } from "@/core/config/auth-config-token.constants";
import type { IAuthConfig } from "@/core/config/auth-config";

/** The owner has every permission, and nobody else has any. */
@Injectable()
export class OwnerAuthorizer implements IAuthorizer {
  constructor(
    @Inject(AUTH_CONFIG_TOKEN) private readonly config: IAuthConfig,
  ) {}

  async can(userId: string): Promise<boolean> {
    return userId === this.config.ownerId;
  }
}
