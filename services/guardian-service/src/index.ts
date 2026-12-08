import { WorkerEntrypoint } from "cloudflare:workers";
import { AppError, toErrorResponse } from "@final-third/errors";
import type {
  EvaluateSubmissionInput,
  EvaluateSubmissionOutput,
  GetTelemetrySummaryInput,
  GuardianServiceRpc,
  ListAuditEventsInput,
  ListAuditEventsOutput,
  ListReviewQueueInput,
  ListReviewQueueOutput,
  RecordModDecisionInput,
  RecordModDecisionOutput,
  RegionControlState,
  RegionControlsSnapshot,
  SetRegionControlInput,
  TelemetrySummary,
} from "@final-third/rpc-types";
import { handleGetRegionControls, handleSetRegionControl } from "./handlers/controls.js";
import { handleEvaluateSubmission } from "./handlers/evaluate.js";
import {
  handleGetTelemetrySummary,
  handleListAuditEvents,
  handleListReviewQueue,
  handleRecordModDecision,
} from "./handlers/moderation.js";

export interface GuardianServiceDeps {
  readonly now?: () => Date;
  readonly generateId?: () => string;
}

export class GuardianService extends WorkerEntrypoint<Env> implements GuardianServiceRpc {
  private readonly now: () => Date;
  private readonly generateId: () => string;

  constructor(ctx: ExecutionContext, env: Env, deps: GuardianServiceDeps = {}) {
    super(ctx, env);
    this.now = deps.now ?? (() => new Date());
    this.generateId = deps.generateId ?? (() => crypto.randomUUID());
  }

  evaluateSubmission(input: EvaluateSubmissionInput): Promise<EvaluateSubmissionOutput> {
    void this.now;
    return handleEvaluateSubmission(this.env, input, {
      generateId: this.generateId,
    });
  }

  listReviewQueue(input: ListReviewQueueInput): Promise<ListReviewQueueOutput> {
    return handleListReviewQueue(this.env, input);
  }

  recordModDecision(input: RecordModDecisionInput): Promise<RecordModDecisionOutput> {
    return handleRecordModDecision(this.env, input, {
      generateId: this.generateId,
    });
  }

  listAuditEvents(input: ListAuditEventsInput): Promise<ListAuditEventsOutput> {
    return handleListAuditEvents(this.env, input);
  }

  getTelemetrySummary(input?: GetTelemetrySummaryInput): Promise<TelemetrySummary> {
    return handleGetTelemetrySummary(this.env, input, { now: this.now });
  }

  getRegionControls(): Promise<RegionControlsSnapshot> {
    return handleGetRegionControls(this.env);
  }

  setRegionControl(input: SetRegionControlInput): Promise<RegionControlState> {
    return handleSetRegionControl(this.env, input, {
      generateId: this.generateId,
    });
  }
}

export default {
  fetch(): Response {
    return toErrorResponse(
      AppError.upstreamUnavailable("Direct HTTP access to internal guardian-service is disabled."),
    );
  },
} satisfies ExportedHandler<Env>;
