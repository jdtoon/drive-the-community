import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string): string => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

describe("public-pwa shell", () => {
  it("has an installable manifest", () => {
    const m = JSON.parse(read("static/manifest.webmanifest")) as Record<string, unknown>;
    expect(m.name).toBe("The Final Third");
    expect(m.display).toBe("standalone");
    expect(m.scope).toBe("/");
  });

  it("sends no-referrer (private receipt links) and nosniff", () => {
    const headers = read("static/_headers");
    expect(headers).toContain("Referrer-Policy: no-referrer");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
  });

  it("service worker never caches dynamic /api/ responses", () => {
    expect(read("src/service-worker.ts")).toContain('"/api/"');
  });

  it("worker routes /api/ to the gateway only", async () => {
    const { isGatewayPath, hardenHeaders } = await import("../worker/headers.js");
    expect(isGatewayPath("/api/globe/snapshot")).toBe(true);
    expect(isGatewayPath("/ops/api/queue")).toBe(false);
    expect(hardenHeaders(new Headers()).get("Referrer-Policy")).toBe("no-referrer");
  });

  it("is pinned to the approved Cloudflare account", () => {
    expect(read("wrangler.jsonc")).toContain("5732073e8e2929e69b8ee7b47b5734fb");
  });
});
