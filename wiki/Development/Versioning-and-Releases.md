# Versioning, Releases & Trunk Policy

## Semantic Versioning (`MAJOR.MINOR.PATCH`)
- **`0.1.0`** — Kickoff repo, workspace, CI, canonical wiki, skills & 32-issue backlog (`F1`, `F2`, `F4`).
- **`0.2.0`** — Cloudflare platform, sharded D1s, pure domain engines & core RPC services live in staging (`C1`–`C3`, `E1`–`E4`, `M1`–`M2`).
- **`0.3.0`** — Locked design system (`D1`–`D3`) + Public PWA with 3D globe, composer, Night Watch, Qiyam & Share Card (`P1`–`P5`).
- **`0.4.0`** — Private Ops PWA behind Cloudflare Access + full Playwright MCP & a11y proofs (`M3`, `V1`–`V3`).
- **`1.0.0-rc.1`** — Hardening complete, staging soak verified, production promotion dry-run (`C5`, `E5`, `M4`, `V4`).
- **`1.0.0`** — Frozen BuildGood 2026 submission build promoted to production (`F6`), tagged `v1.0.0` until winners are announced.

## Bumping Versions Atomically
```bash
pnpm release:version 0.2.0
pnpm check:version-drift
```
Update [CHANGELOG.md](../../CHANGELOG.md) in the same PR.

## Trunk & Promotion Flow
1. Short-lived branch off `main` → PR → green `CI Verify` → squash-merge to `main`.
2. Merge to `main` automatically deploys **Staging** (`.github/workflows/deploy-staging.yml`).
3. Verify Staging with Playwright MCP and attach redacted proof to the issue.
4. Promote the **exact verified `main` SHA** to **Production** via manual `.github/workflows/promote-production.yml` (`workflow_dispatch`).
