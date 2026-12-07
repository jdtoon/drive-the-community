---
name: cloudflare-release-and-recovery
description: Safe deployment, staging verification, pinned-SHA production promotion, rollback, and D1 Time Travel recovery on Cloudflare Account 5732073e8e2929e69b8ee7b47b5734fb.
---

# Skill: Cloudflare Release, Promotion & Recovery

## Mandatory Account Guardrail
Always verify you are targeting **`Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)** — NEVER `dfd8...`.
```bash
export CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb
wrangler whoami
```

## Pre-Deploy Checklist
1. Every modified Worker has `compatibility_date = "2026-12-07"` (or newer verified), `observability.enabled = true`, and `observability.traces.enabled = true`.
2. Run `wrangler types` inside every Worker whose bindings changed.
3. Verify `pnpm check:all && pnpm build` passes cleanly.
4. Confirm D1 migrations are additive and backward-compatible.

## Staging → Production Promotion
1. Squash-merge PR to `main` → wait for **Deploy Staging** workflow to succeed.
2. Verify staging endpoints and capture redacted Playwright MCP proof.
3. Trigger **Promote Production** (`workflow_dispatch`) with the **exact verified `main` SHA**, SemVer `release_version`, and `staging_proof_issue`.
4. Verify live production health, Public PWA load, and Ops PWA Access gate.

## Rollback & D1 Recovery
- **Worker Rollback:** Re-run **Promote Production** with the last known-good SHA, or run `wrangler rollback` per Worker with `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`.
- **D1 Time Travel:** Inspect `wrangler d1 time-travel info <db-name>` and rehearse recovery in staging before ever touching production.
- See full procedure in `wiki/Runbooks/Cloudflare-Deploy-and-Rollback.md`.
