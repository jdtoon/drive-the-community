import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (rel: string): string => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

describe("ops-pwa isolation", () => {
  const manifest = JSON.parse(read("static/manifest.webmanifest")) as Record<string, string>;
  const publicManifest = JSON.parse(
    readFileSync(new URL("../../public-pwa/static/manifest.webmanifest", import.meta.url), "utf8"),
  ) as Record<string, string>;

  it("has a manifest distinct from public-pwa", () => {
    expect(manifest.name).toBe("Final Third Ops");
    expect(publicManifest.name).toBe("The Final Third");
    expect(manifest.id).not.toBe(publicManifest.id);
  });

  it("sends no-store and no-referrer on every asset", () => {
    const headers = read("static/_headers");
    expect(headers).toContain("Referrer-Policy: no-referrer");
    expect(headers).toContain("Cache-Control: no-store");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
  });

  it("service worker bypasses /ops/api/ and clears caches on sign-out", () => {
    const sw = read("src/service-worker.ts");
    expect(sw).toContain('"/ops/api/"');
    expect(sw).toContain("ft-ops-signout");
  });

  it("worker forces no-store on gateway responses", async () => {
    const { hardenHeaders, isGatewayPath } = await import("../worker/headers.js");
    const h = hardenHeaders(new Headers({ "Cache-Control": "max-age=60" }));
    expect(h.get("Cache-Control")).toBe("no-store");
    expect(h.get("Referrer-Policy")).toBe("no-referrer");
    expect(isGatewayPath("/ops/api/queue")).toBe(true);
    expect(isGatewayPath("/index.html")).toBe(false);
  });

  it("is pinned to the approved Cloudflare account", () => {
    const cfg = read("wrangler.jsonc");
    expect(cfg).toContain("5732073e8e2929e69b8ee7b47b5734fb");
    expect(cfg).toContain("2026-12-07");
  });
});
