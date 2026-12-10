export type LaunchEnvironment = "staging" | "production";

export interface LaunchLinks {
  readonly environment: LaunchEnvironment;
  readonly publicPwaUrl: string;
  readonly previewWatchUrl: string;
  readonly canonicalUrl: string;
}

const WORKERS_DEV_DOMAIN = "drivethecommunity.workers.dev";

const ENV_ORIGINS: Readonly<
  Record<
    LaunchEnvironment,
    {
      readonly launch: string;
      readonly publicPwa: string;
    }
  >
> = {
  staging: {
    launch: `https://final-third-launch-staging.${WORKERS_DEV_DOMAIN}`,
    publicPwa: `https://final-third-public-pwa-staging.${WORKERS_DEV_DOMAIN}`,
  },
  production: {
    launch: `https://final-third-launch.${WORKERS_DEV_DOMAIN}`,
    publicPwa: `https://final-third-public-pwa.${WORKERS_DEV_DOMAIN}`,
  },
};

export function detectLaunchEnvironment(hostname: string): LaunchEnvironment {
  const normalized = hostname.trim().toLowerCase();
  if (normalized.includes("staging") || normalized === "localhost" || normalized === "127.0.0.1") {
    return "staging";
  }
  return "production";
}

export function resolveLaunchLinks(hostname: string): LaunchLinks {
  const environment = detectLaunchEnvironment(hostname);
  const origins = ENV_ORIGINS[environment];

  return {
    environment,
    publicPwaUrl: `${origins.publicPwa}/`,
    previewWatchUrl: `${origins.publicPwa}/?preview=3am`,
    canonicalUrl: `${origins.launch}/`,
  };
}
