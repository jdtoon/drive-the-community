/**
 * Cloudflare API, placeholder template, and post-deploy health check helpers.
 * Re-exported through scripts/lib/deploy-env-helpers.mjs to preserve a single entry module.
 */

export const PINNED_ACCOUNT_ID = "5732073e8e2929e69b8ee7b47b5734fb";

/**
 * Generates minimal placeholder Worker JS source exporting fetch + stub WorkerEntrypoint classes.
 */
export function buildPlaceholderWorkerSource() {
  return `import { WorkerEntrypoint } from "cloudflare:workers";

function unavailableError() {
  const payload = {
    code: "UPSTREAM_UNAVAILABLE",
    status: 503,
    humanMessage: "Service not yet deployed",
  };
  return new Error(\`\${payload.humanMessage}\\n[ft-app-error]\${JSON.stringify(payload)}\`);
}

function unavailableResponse() {
  return new Response(
    JSON.stringify({ error: "Service not yet deployed", code: "UPSTREAM_UNAVAILABLE" }),
    {
      status: 503,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}

export class DuaService extends WorkerEntrypoint {
  async submitApprovedDua() { throw unavailableError(); }
  async submitHeldDua() { throw unavailableError(); }
  async listNightWatchFeed() { throw unavailableError(); }
  async recordAmeen() { throw unavailableError(); }
  async getMyDuasByReceiptHashes() { throw unavailableError(); }
  async deleteByReceiptHash() { throw unavailableError(); }
  async flagDua() { throw unavailableError(); }
  async resolveModerationItem() { throw unavailableError(); }
}

export class GuardianService extends WorkerEntrypoint {
  async evaluateSubmission() { throw unavailableError(); }
  async listReviewQueue() { throw unavailableError(); }
  async recordModDecision() { throw unavailableError(); }
  async listAuditEvents() { throw unavailableError(); }
  async getRegionControls() { throw unavailableError(); }
  async setRegionControl() { throw unavailableError(); }
}

export class NightHubService extends WorkerEntrypoint {
  async fetch() { return unavailableResponse(); }
  async broadcastDuaArc() { throw unavailableError(); }
  async broadcastAmeenArc() { throw unavailableError(); }
  async getGlobePresenceSnapshot() { throw unavailableError(); }
}

export class ContentService extends WorkerEntrypoint {
  async getQiyamPassages() { throw unavailableError(); }
  async getOptionalCharityCard() { throw unavailableError(); }
}

export default {
  async fetch() {
    return unavailableResponse();
  },
};
`;
}

/**
 * Generates wrangler.jsonc content for a workers_dev=false internal placeholder service.
 */
export function buildPlaceholderWranglerConfig(
  scriptName,
  accountId = PINNED_ACCOUNT_ID,
  compatibilityDate = "2026-12-07",
) {
  return JSON.stringify(
    {
      name: scriptName,
      main: "index.mjs",
      account_id: accountId,
      compatibility_date: compatibilityDate,
      workers_dev: false,
      observability: {
        enabled: true,
        logs: { enabled: true },
        traces: { enabled: true },
      },
    },
    null,
    2,
  );
}

/**
 * Walks paginated GET /accounts/${accountId}/workers/scripts (per_page=100)
 * and returns a Set of existing Worker script names.
 */
export async function listExistingWorkerScripts(accountId, apiToken, fetchImpl = fetch) {
  if (accountId !== PINNED_ACCOUNT_ID) {
    throw new Error(`Refusing script lookup for unpinned account "${accountId}".`);
  }
  const existing = new Set();
  const perPage = 100;
  const maxPages = 50;

  for (let page = 1; page <= maxPages; page += 1) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/scripts?per_page=${perPage}&page=${page}`;
    const response = await fetchImpl(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(
        `Cloudflare workers/scripts query failed with HTTP ${response.status} on page ${page}.`,
      );
    }
    const payload = await response.json();
    if (payload?.success === false) {
      throw new Error(`Cloudflare workers/scripts API returned success=false on page ${page}.`);
    }
    const items = Array.isArray(payload?.result) ? payload.result : [];
    let addedOnPage = 0;
    for (const item of items) {
      const id = item?.id ?? item?.name;
      if (typeof id === "string" && id.length > 0 && !existing.has(id)) {
        existing.add(id);
        addedOnPage += 1;
      }
    }

    const totalCount = payload?.result_info?.total_count;
    const totalPages = payload?.result_info?.total_pages;
    if (items.length === 0 || items.length < perPage || addedOnPage === 0) {
      break;
    }
    if (typeof totalPages === "number" && page >= totalPages) {
      break;
    }
    if (typeof totalCount === "number" && existing.size >= totalCount) {
      break;
    }
  }

  return existing;
}

/**
 * Polls a health endpoint with exponential backoff up to timeoutMs expecting 200 { status: "ok" }.
 */
export async function pollHealthEndpoint(url, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleepImpl =
    options.sleepImpl ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const nowImpl = options.nowImpl ?? Date.now;
  const timeoutMs = options.timeoutMs ?? 60_000;
  const initialDelayMs = options.initialDelayMs ?? 1_000;

  const deadline = nowImpl() + timeoutMs;
  let delayMs = initialDelayMs;
  let lastError = "No attempts made";

  while (true) {
    try {
      const res = await fetchImpl(url, { method: "GET" });
      if (res.status === 200) {
        const body = await res.json();
        if (body && body.status === "ok") {
          return body;
        }
        lastError = `Unexpected body: ${JSON.stringify(body)}`;
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }

    const remaining = deadline - nowImpl();
    if (remaining <= 0) {
      throw new Error(`Health check timed out for ${url}: ${lastError}`);
    }
    const waitMs = Math.min(delayMs, remaining);
    await sleepImpl(waitMs);
    delayMs = Math.min(delayMs * 2, 10_000);
  }
}

/**
 * Verifies post-deploy gateway health and ops auth fail-closed headers.
 */
export async function verifyGatewayHealth(healthEndpoints, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const publicHealth = await pollHealthEndpoint(healthEndpoints.publicHealthUrl, options);
  const opsHealth = await pollHealthEndpoint(healthEndpoints.opsHealthUrl, options);

  const authRes = await fetchImpl(healthEndpoints.opsAuthCheckUrl, { method: "GET" });
  if (authRes.status !== 401) {
    throw new Error(
      `Expected ${healthEndpoints.opsAuthCheckUrl} to fail closed with 401, got ${authRes.status}.`,
    );
  }
  const cacheControl = authRes.headers.get("cache-control") ?? "";
  if (!cacheControl.toLowerCase().includes("no-store")) {
    throw new Error(
      `Expected Cache-Control containing "no-store" on ${healthEndpoints.opsAuthCheckUrl}, got "${cacheControl}".`,
    );
  }

  return {
    publicHealth,
    opsHealth,
    opsAuthStatus: authRes.status,
    opsAuthCacheControl: cacheControl,
  };
}
