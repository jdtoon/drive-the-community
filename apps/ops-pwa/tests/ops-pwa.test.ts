import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { createOpsClient, OFFLINE_BLOCKED_MESSAGE } from "../src/lib/api/ops-client.js";

const read = (rel: string): string => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

function collectSrcFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectSrcFiles(full));
    } else if (entry.endsWith(".ts") || entry.endsWith(".svelte")) {
      out.push(full);
    }
  }
  return out;
}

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

  it("uses zero localStorage, sessionStorage, indexedDB, or raw hex across src/**", () => {
    const testsDir = dirname(fileURLToPath(import.meta.url));
    const srcDir = join(testsDir, "..", "src");
    const files = collectSrcFiles(srcDir);

    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\blocalStorage\b/);
      expect(content).not.toMatch(/\bsessionStorage\b/);
      expect(content).not.toMatch(/\bindexedDB\b/);
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
  });
});

describe("ops-client no-store, auth gate & offline blocking", () => {
  it("sends cache: no-store and same-origin credentials on every API call", async () => {
    const fetchSpy = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            authenticated: true,
            role: "moderator",
            subjectLabel: "mod_7565ed13",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    const client = createOpsClient({ fetchFn: fetchSpy, isOnline: () => true });

    const res = await client.fetchSession();
    expect(res).toEqual({
      kind: "ok",
      data: {
        authenticated: true,
        role: "moderator",
        subjectLabel: "mod_7565ed13",
      },
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/ops/api/session",
      expect.objectContaining({
        cache: "no-store",
        credentials: "same-origin",
      }),
    );
  });

  it("maps 401, 403, offline, and 409 conflict explicitly without throwing", async () => {
    const offlineClient = createOpsClient({
      fetchFn: vi.fn(),
      isOnline: () => false,
    });
    const offlineRes = await offlineClient.fetchQueue({ status: "pending" });
    expect(offlineRes).toEqual({
      kind: "offline",
      message: OFFLINE_BLOCKED_MESSAGE,
    });

    const networkFailClient = createOpsClient({
      fetchFn: vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
      isOnline: () => true,
    });
    expect((await networkFailClient.fetchTelemetry()).kind).toBe("offline");

    const unauthClient = createOpsClient({
      fetchFn: vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "Access JWT required", code: "UNAUTHORIZED" }), {
            status: 401,
          }),
      ),
      isOnline: () => true,
    });
    expect(await unauthClient.fetchQueue()).toEqual({
      kind: "unauthorized",
      message: "Access JWT required",
    });

    const forbiddenClient = createOpsClient({
      fetchFn: vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "Moderator role required", code: "FORBIDDEN" }), {
            status: 403,
          }),
      ),
      isOnline: () => true,
    });
    expect(
      await forbiddenClient.updateRegionControl("emea", {
        slowMode: true,
        paused: false,
        reasonNote: "Auditor write attempt",
      }),
    ).toEqual({
      kind: "forbidden",
      message: "Moderator role required",
    });

    const conflictClient = createOpsClient({
      fetchFn: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: "Moderation queue item has already been resolved.",
              code: "VALIDATION_ERROR",
            }),
            { status: 409 },
          ),
      ),
      isOnline: () => true,
    });
    expect(
      await conflictClient.submitModDecision("q_1", {
        duaId: "emea_01JABCDEF123456",
        shard: "emea",
        resolution: "approve",
        reasonNote: "Duplicate click test",
      }),
    ).toEqual({
      kind: "error",
      status: 409,
      code: "VALIDATION_ERROR",
      message: "Moderation queue item has already been resolved.",
    });
  });
});
