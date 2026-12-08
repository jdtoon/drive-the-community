export interface OpsGatewayEnv {
  readonly ENVIRONMENT: string;
  readonly SERVICE_NAME: string;
  readonly ALLOWED_ORIGINS: string;
  readonly RATE_LIMIT_SALT?: string;
  readonly ACCESS_ISSUER: string;
  readonly ACCESS_AUD?: string;
  readonly ACCESS_JWKS_URL?: string;
  readonly MODERATOR_SUBJECTS?: string;
  readonly AUDITOR_SUBJECTS?: string;
  readonly RL_OPS?: RateLimit;
  readonly DUA_SERVICE?: Service;
  readonly GUARDIAN_SERVICE?: Service;
}
