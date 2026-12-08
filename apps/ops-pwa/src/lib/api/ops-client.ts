import type {
  ListAuditEventsInput,
  ListAuditEventsOutput,
  ListReviewQueueInput,
  ListReviewQueueOutput,
  ModDecisionRequest,
  OpsSessionResponse,
  RecordModDecisionOutput,
  RegionControlRequest,
  RegionControlState,
  RegionControlsSnapshot,
  RegionShard,
  ResolveModerationItemOutput,
  TelemetrySummary,
} from "@final-third/rpc-types";

export const OFFLINE_BLOCKED_MESSAGE =
  "Ops moderation requires an authenticated live connection — zero offline cache";

export type OpsApiResult<T> =
  | { readonly kind: "ok"; readonly data: T }
  | { readonly kind: "unauthorized"; readonly message: string }
  | { readonly kind: "forbidden"; readonly message: string }
  | { readonly kind: "offline"; readonly message: string }
  | {
      readonly kind: "error";
      readonly status: number;
      readonly code: string;
      readonly message: string;
    };

export interface ModDecisionResponse {
  readonly decision: RecordModDecisionOutput;
  readonly resolution: ResolveModerationItemOutput;
}

export interface OpsClientDeps {
  readonly fetchFn?: typeof fetch;
  readonly isOnline?: () => boolean;
}

interface ErrorPayload {
  readonly error?: string;
  readonly code?: string;
}

function defaultIsOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

async function parseErrorBody(res: Response): Promise<ErrorPayload> {
  try {
    const parsed = (await res.json()) as unknown;
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as ErrorPayload;
    }
    return {};
  } catch {
    return {};
  }
}

export function createOpsClient(deps: OpsClientDeps = {}) {
  const fetchFn = deps.fetchFn ?? ((input, init) => fetch(input, init));
  const isOnline = deps.isOnline ?? defaultIsOnline;

  async function requestJson<T>(path: string, init: RequestInit = {}): Promise<OpsApiResult<T>> {
    if (!isOnline()) {
      return { kind: "offline", message: OFFLINE_BLOCKED_MESSAGE };
    }

    let res: Response;
    try {
      res = await fetchFn(path, {
        ...init,
        cache: "no-store",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
          ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(init.headers ?? {}),
        },
      });
    } catch {
      return {
        kind: "offline",
        message: OFFLINE_BLOCKED_MESSAGE,
      };
    }

    if (res.status === 401) {
      const payload = await parseErrorBody(res);
      return {
        kind: "unauthorized",
        message: payload.error ?? "Cloudflare Access verification is required.",
      };
    }

    if (res.status === 403) {
      const payload = await parseErrorBody(res);
      return {
        kind: "forbidden",
        message: payload.error ?? "Your Access role cannot perform this operation.",
      };
    }

    if (!res.ok) {
      const payload = await parseErrorBody(res);
      return {
        kind: "error",
        status: res.status,
        code: payload.code ?? "HTTP_ERROR",
        message: payload.error ?? `Request failed with status ${res.status}.`,
      };
    }

    try {
      const data = (await res.json()) as T;
      return { kind: "ok", data };
    } catch {
      return {
        kind: "error",
        status: res.status,
        code: "INVALID_JSON",
        message: "Received malformed JSON from ops-gateway.",
      };
    }
  }

  return {
    fetchSession(): Promise<OpsApiResult<OpsSessionResponse>> {
      return requestJson<OpsSessionResponse>("/ops/api/session");
    },

    fetchQueue(params: ListReviewQueueInput = {}): Promise<OpsApiResult<ListReviewQueueOutput>> {
      const qs = new URLSearchParams();
      if (params.shard !== undefined) qs.set("shard", params.shard);
      if (params.status !== undefined) qs.set("status", params.status);
      if (params.limit !== undefined) qs.set("limit", String(params.limit));
      if (params.cursor !== undefined) qs.set("cursor", params.cursor);
      const suffix = qs.size > 0 ? `?${qs.toString()}` : "";
      return requestJson<ListReviewQueueOutput>(`/ops/api/queue${suffix}`);
    },

    submitModDecision(
      queueItemId: string,
      body: ModDecisionRequest,
    ): Promise<OpsApiResult<ModDecisionResponse>> {
      return requestJson<ModDecisionResponse>(
        `/ops/api/queue/${encodeURIComponent(queueItemId)}/decision`,
        {
          method: "POST",
          body: JSON.stringify(body),
        },
      );
    },

    fetchTelemetry(shard?: RegionShard): Promise<OpsApiResult<TelemetrySummary>> {
      const suffix = shard !== undefined ? `?shard=${encodeURIComponent(shard)}` : "";
      return requestJson<TelemetrySummary>(`/ops/api/telemetry${suffix}`);
    },

    fetchAuditEvents(
      params: ListAuditEventsInput = {},
    ): Promise<OpsApiResult<ListAuditEventsOutput>> {
      const qs = new URLSearchParams();
      if (params.shard !== undefined) qs.set("shard", params.shard);
      if (params.decision !== undefined) qs.set("decision", params.decision);
      if (params.limit !== undefined) qs.set("limit", String(params.limit));
      if (params.cursor !== undefined) qs.set("cursor", params.cursor);
      const suffix = qs.size > 0 ? `?${qs.toString()}` : "";
      return requestJson<ListAuditEventsOutput>(`/ops/api/audit${suffix}`);
    },

    fetchRegionControls(): Promise<OpsApiResult<RegionControlsSnapshot>> {
      return requestJson<RegionControlsSnapshot>("/ops/api/controls");
    },

    updateRegionControl(
      shard: RegionShard,
      body: RegionControlRequest,
    ): Promise<OpsApiResult<RegionControlState>> {
      return requestJson<RegionControlState>(`/ops/api/controls/${encodeURIComponent(shard)}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
    },
  };
}

export async function purgeOpsServiceWorkerCaches(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    navigator.serviceWorker.controller?.postMessage("ft-ops-signout");
    const reg = await navigator.serviceWorker.ready;
    reg.active?.postMessage("ft-ops-signout");
  } catch {
    // Best-effort purge when SW is absent in dev/test contexts.
  }
}

export const opsClient = createOpsClient();
