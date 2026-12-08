export interface PublicGatewayEnv {
  readonly ENVIRONMENT: string;
  readonly SERVICE_NAME: string;
  readonly ALLOWED_ORIGINS: string;
  readonly RATE_LIMIT_SALT?: string;
  readonly RL_PUBLIC_WRITE?: RateLimit;
  readonly RL_PUBLIC_READ?: RateLimit;
  readonly DUA_SERVICE?: Service;
  readonly GUARDIAN_SERVICE?: Service;
  readonly NIGHT_HUB_SERVICE?: Service;
  readonly CONTENT_SERVICE?: Service;
}
