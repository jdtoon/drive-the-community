# Verification Proof — `M2` (Issue #21)

- **Issue:** [#21](https://github.com/jdtoon/drive-the-community/issues/21) — `[M2] Build services/guardian-service`
- **Account Pinning:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb`; `workers_dev: false` on all envs.
- **Branch:** `feat/m2-guardian-service`
- **Date Verified:** 2026-12-08
- **Tooling:** Node `node:sqlite` D1 harness (real SQLite, real `0001_init.sql` incl. append-only triggers), Vitest 3.1.4.

> **Redaction Note:** All fixtures are synthetic. No remote credentials or production data were used.

## Vitest (`services/guardian-service`, 12/12 pass)

| Case | Result |
| --- | --- |
| Sincere text → `approved`, audit row with `target_dua_id = NULL` and 64-hex `text_sha256` | PASS |
| PII (rule layer) → `soft_rejected`; raw digits absent from every D1 string | PASS |
| Crisis → `crisis_intercept`; raw text absent from every D1 string | PASS |
| AI stub reject → `soft_rejected`; no plaintext persisted | PASS |
| Borderline → `flagged_review` + one `moderation_queue` row | PASS |
| Malformed Workers AI output → fails safe to `flagged_review` | PASS |
| Workers AI throws → fails safe to `flagged_review` | PASS |
| Valid remote Workers AI approval uses `@cf/meta/llama-3.1-8b-instruct-fast` | PASS |
| `UPDATE` / `DELETE` on `audit_events` → `audit_events is append-only` | PASS |
| `recordModDecision` scrubs preview text, appends moderator audit row, moderator id stored only hashed | PASS |
| Unknown queue item → `NOT_FOUND` | PASS |
| Paused region → `soft_rejected`, zero plaintext stored | PASS |

## Workspace gates

- `pnpm check:all` and `pnpm build`: green (see PR / CI Verify).
- `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb node scripts/deploy-env.mjs --env staging --dry-run`: `Step 3 (Service guardian-service): DEPLOY`.

## Open item — live staging Workers AI proof

The acceptance criterion "real Workers AI verified in staging on 4 sample categories" is **not yet captured**: `guardian-service` has no public route by design, so the live 4-case run needs a staging deploy plus a permitted invoker. Tracked as a follow-up on #21.

## Live staging 4-category classification (2026-12-08, `final-third-public-gw-staging`)

`POST /api/duas` (category `family`) with synthetic inputs. Receipt tokens and dua IDs redacted; rejected text is not echoed or stored.

| Case | Input (synthetic) | HTTP result |
| --- | --- | --- |
| Sincere | benign family-health dua | `status: approved`, shard `emea`, receipt `thl_emea_[REDACTED]` |
| PII | text containing phone and email | `status: soft_rejected`, `CONTAINS_PII`, "Nothing was saved." |
| Crisis | self-harm phrasing | `status: crisis_intercept`, `CRISIS_KEYWORD_MATCH` |
| Borderline | resentful/imprecatory text | `status: flagged_review`, held for guardian review, receipt `thl_emea_[REDACTED]` |

All four decision paths return the expected discriminated-union status on staging.
