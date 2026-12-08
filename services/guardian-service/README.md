# `@final-third/guardian-service`

Private Cloudflare Worker RPC service (`GuardianService` `WorkerEntrypoint`) providing two-layer submission safety evaluation, moderation queue management, immutable audit logging, and regional circuit-breaker controls for The Final Third / Thuluth.

## Architecture & Invariants

- **Private RPC only (`workers_dev: false`):** No public HTTP routes. Direct `fetch()` requests fail closed with `503 UPSTREAM_UNAVAILABLE`.
- **Two-layer evaluation:**
  - **Layer 1 (`@final-third/adab-rules`):** Deterministic crisis, length, PII, link/handle, spam, and profanity pre-filter.
  - **Layer 2 (Workers AI `@cf/meta/llama-3.1-8b-instruct-fast`):** Content-safety classifier with `<submission>` delimiter framing, strict JSON schema validation, 4,000ms hard timeout, and fail-safe routing to `flagged_review` on errors, timeouts, malformed outputs, or missing `AI` binding when `AI_MODE === "remote"`.
- **Zero plaintext retention on rejections/crisis:** `soft_rejected` and `crisis_intercept` outcomes never persist plaintext in `audit_events`, `moderation_queue`, or logs — only `SHA-256(normalizedText)`, reason code, rule/model version, shard, and timestamp.
- **Append-only audit trail:** SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers enforce immutability on `audit_events`.
- **Queue scrubbing:** Pending flagged items hold `preview_text` only until resolution, when `recordModDecision` scrubs `preview_text = '[resolved]'` and pseudonymizes `resolved_by` via `SHA-256`.

## Commands

```bash
pnpm --filter @final-third/guardian-service run types
pnpm --filter @final-third/guardian-service run typecheck
pnpm --filter @final-third/guardian-service run test
```
