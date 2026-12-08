import { WorkerEntrypoint } from "cloudflare:workers";
import { AppError, toErrorResponse } from "@final-third/errors";
import type {
  DeleteByReceiptInput,
  DeleteByReceiptOutput,
  DuaServiceRpc,
  FlagDuaInput,
  FlagDuaOutput,
  GetMyDuasInput,
  GetMyDuasOutput,
  ListNightWatchFeedInput,
  ListNightWatchFeedOutput,
  RecordAmeenInput,
  RecordAmeenOutput,
  ResolveModerationItemInput,
  ResolveModerationItemOutput,
  SubmitApprovedDuaInput,
  SubmitDuaRecordOutput,
  SubmitHeldDuaInput,
} from "@final-third/rpc-types";
import { handleRecordAmeen } from "./handlers/ameen.js";
import { handleListNightWatchFeed } from "./handlers/feed.js";
import { handleFlagDua, handleResolveModerationItem } from "./handlers/moderation.js";
import { handleDeleteByReceiptHash, handleGetMyDuasByReceiptHashes } from "./handlers/receipts.js";
import { handleSubmitApprovedDua, handleSubmitHeldDua } from "./handlers/submit.js";

export interface DuaServiceDeps {
  readonly now?: () => Date;
}

export class DuaService extends WorkerEntrypoint<Env> implements DuaServiceRpc {
  private readonly now: () => Date;

  constructor(ctx: ExecutionContext, env: Env, deps: DuaServiceDeps = {}) {
    super(ctx, env);
    this.now = deps.now ?? (() => new Date());
  }

  submitApprovedDua(input: SubmitApprovedDuaInput): Promise<SubmitDuaRecordOutput> {
    return handleSubmitApprovedDua(this.env, input);
  }

  submitHeldDua(input: SubmitHeldDuaInput): Promise<SubmitDuaRecordOutput> {
    return handleSubmitHeldDua(this.env, input);
  }

  listNightWatchFeed(input: ListNightWatchFeedInput): Promise<ListNightWatchFeedOutput> {
    return handleListNightWatchFeed(this.env, input, { now: this.now });
  }

  recordAmeen(input: RecordAmeenInput): Promise<RecordAmeenOutput> {
    return handleRecordAmeen(this.env, input);
  }

  getMyDuasByReceiptHashes(input: GetMyDuasInput): Promise<GetMyDuasOutput> {
    return handleGetMyDuasByReceiptHashes(this.env, input, { now: this.now });
  }

  deleteByReceiptHash(input: DeleteByReceiptInput): Promise<DeleteByReceiptOutput> {
    return handleDeleteByReceiptHash(this.env, input);
  }

  flagDua(input: FlagDuaInput): Promise<FlagDuaOutput> {
    return handleFlagDua(this.env, input);
  }

  resolveModerationItem(input: ResolveModerationItemInput): Promise<ResolveModerationItemOutput> {
    return handleResolveModerationItem(this.env, input);
  }
}

export default {
  fetch(): Response {
    return toErrorResponse(
      AppError.upstreamUnavailable("Direct HTTP access to internal dua-service is disabled."),
    );
  },
} satisfies ExportedHandler<Env>;
