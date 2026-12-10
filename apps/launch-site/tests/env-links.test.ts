import { describe, expect, it } from "vitest";
import { detectLaunchEnvironment, resolveLaunchLinks } from "../src/env-links.js";

describe("launch-site env-links", () => {
  it("detects staging for staging workers.dev hostnames and localhost", () => {
    expect(
      detectLaunchEnvironment("final-third-launch-staging.drivethecommunity.workers.dev"),
    ).toBe("staging");
    expect(detectLaunchEnvironment("localhost")).toBe("staging");
    expect(detectLaunchEnvironment("127.0.0.1")).toBe("staging");
  });

  it("detects production for production workers.dev and custom domains", () => {
    expect(detectLaunchEnvironment("final-third-launch.drivethecommunity.workers.dev")).toBe(
      "production",
    );
    expect(detectLaunchEnvironment("thuluth.app")).toBe("production");
  });

  it("resolves staging CTA URLs when hosted on staging", () => {
    const links = resolveLaunchLinks("final-third-launch-staging.drivethecommunity.workers.dev");
    expect(links.environment).toBe("staging");
    expect(links.publicPwaUrl).toBe(
      "https://final-third-public-pwa-staging.drivethecommunity.workers.dev/",
    );
    expect(links.previewWatchUrl).toBe(
      "https://final-third-public-pwa-staging.drivethecommunity.workers.dev/?preview=3am",
    );
    expect(links.opsShowcaseUrl).toBe(
      "https://final-third-ops-pwa-staging.drivethecommunity.workers.dev/showcase",
    );
  });

  it("resolves production CTA URLs when hosted on production", () => {
    const links = resolveLaunchLinks("final-third-launch.drivethecommunity.workers.dev");
    expect(links.environment).toBe("production");
    expect(links.publicPwaUrl).toBe(
      "https://final-third-public-pwa.drivethecommunity.workers.dev/",
    );
    expect(links.previewWatchUrl).toBe(
      "https://final-third-public-pwa.drivethecommunity.workers.dev/?preview=3am",
    );
    expect(links.opsShowcaseUrl).toBe(
      "https://final-third-ops-pwa.drivethecommunity.workers.dev/showcase",
    );
  });
});
