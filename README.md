# Thuluth (*ثلث*)

*The last third of the night*

> **BuildGood — Ramadan Global Buildathon (7–13 Dec 2026) · Social Good Track**  
> **Version:** `v1.0.2` · **Submission Freeze Deadline:** Monday 14 Dec 2026, 06:59 Johannesburg time (Sunday 13 Dec, 11:59 PM EST)

**Thuluth** is a private, 100% accountless global Night Watch for the Last Third of the Night (*Thuluth al-Layl*). Watch the last third of the night sweep westward across a custom interactive 3D world globe, send an anonymous dua straight into the part of the world praying right now, receive live *Ameen* light arcs across continents, and protect your own quiet Qiyam without social-media noise.

Every submission passes through a two-layer **AI Adab & Safety Guardian** (deterministic pure-TS PII/spam rules + Cloudflare Workers AI classifier + compassionate private Crisis Care intercept), backed by an isolated Cloudflare-Access-gated **Private Ops PWA** with an immutable audit trail.

---

## Fresh-Session Front Door (Start Here in 2 Minutes)

1. **Read orientation & coding rules:** [AGENTS.md](./AGENTS.md)
2. **Read the canonical Wiki (Git source of truth):** [wiki/Home.md](./wiki/Home.md)
   - [Product Scope & 9 Screens](./wiki/Product.md)
   - [Design Direction & Open Polish](./wiki/Design-Direction.md)
   - [Cloudflare Architecture & ADRs](./wiki/Architecture.md)
   - [Sharding, Privacy & Data Retention](./wiki/Data-Sharding-and-Privacy.md)
   - [Explicit Optional Integrations](./wiki/Integrations.md)
   - [32-Issue Roadmap & Dependency Graph](./wiki/Roadmap.md)
   - [Evidence Index](./wiki/Evidence-Index.md)
3. **Pick your next unblocked GitHub issue:**
   ```bash
   gh issue list --repo jdtoon/drive-the-community --label "status:ready" --state open
   ```
4. **Follow the repo skills before coding or verifying:**
   - [Issue Pickup & Interrupted Handoff](./.agents/skills/issue-pickup-and-handoff/SKILL.md)
   - [Playwright MCP Verification & Evidence](./.agents/skills/playwright-mcp-verification/SKILL.md)
   - [Cloudflare Release, Promotion & Rollback](./.agents/skills/cloudflare-release-and-recovery/SKILL.md)

---

## Architecture at a Glance

| Layer | Location | Responsibility |
|---|---|---|
| **Public PWA** | `apps/public-pwa` | Mobile-first, installable, **100% accountless** SvelteKit PWA (3D globe, Private Dua Composer, Night Watch Ameen Deck, My Private Duas, Quiet Qiyam, Zero-PII Share Card). Hosted on Cloudflare Workers Static Assets. |
| **Private Ops PWA** | `apps/ops-pwa` | Isolated moderator origin behind **Cloudflare Access** (`Cache-Control: no-store`): Adab Review Inbox, emergency slow-mode/pause controls, and immutable audit trail. |
| **Edge Gateways** | `services/public-gateway`, `services/ops-gateway` | Browser entrypoints enforcing CORS, rate limits, Access JWT (`aud`/`iss`) verification, and typed RPC forwarding. |
| **Private RPC Services** | `services/dua-service`, `services/guardian-service`, `services/night-hub-service`, `services/content-service` | Capability-oriented Workers with **no public routes**, called exclusively via typed `WorkerEntrypoint` service-binding RPC. |
| **Shared Pure Packages** | `packages/*` | Functional TypeScript libraries (`solar-math`, `adab-rules`, `shard-router`, `rpc-types`, `errors`, `design-tokens`, `ui`) with injected clocks/IDs and zero hidden I/O. |

- **Cloudflare Account (pinned):** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`) — see [environments.json](./environments.json).
- **D1 Horizontal Sharding:** `directory-audit-db` + 3 regional shards (`emea`, `apac`, `americas`) routed deterministically by coarse longitude band. Related writes stay on one shard.
- **External Integrations (Strictly Optional, Read-Only, Zero Login):** **Quran Foundation API** (night verses/audio — **no Quran ID**) and **LaunchGood API** (single optional post-Qiyam charity link), both R2-cached with bundled offline fallbacks.

---

## Common Commands

```bash
pnpm install                 # Install workspace dependencies
pnpm check:all               # Run all static gates + lint + typecheck + tests
pnpm check:version-drift     # Verify root, environments.json & packages share SemVer
pnpm check:wiki-links        # Verify every internal Markdown link resolves
pnpm sync:wiki               # Dry-run GitHub Wiki mirror (pass --push to publish)
pnpm check:bloat             # Enforce <=600-line source file ceiling
pnpm lint                    # Biome lint & format check (pnpm format to fix)
pnpm typecheck               # Workspace TypeScript check
pnpm test                    # Crucial invariant Vitest suites
pnpm release:version <ver>   # Atomic SemVer bump across all workspace manifests
```

---

## Branching, Versioning & Releases

- **Single trunk (`main`):** Short-lived issue branches (`feat/e1-solar-math`, `fix/m2-crisis-copy`), small PRs, squash-merge once `CI Verify` is green.
- **Staging:** Automatic deploy on merge to `main` (`.github/workflows/deploy-staging.yml`).
- **Production:** Manual promotion of an **exact verified `main` SHA** via `.github/workflows/promote-production.yml` with SemVer tag and staging proof issue linked.
- **Versioning & Freeze:** See [CHANGELOG.md](./CHANGELOG.md), [wiki/Development/Versioning-and-Releases.md](./wiki/Development/Versioning-and-Releases.md), and [wiki/Runbooks/Submission-Freeze.md](./wiki/Runbooks/Submission-Freeze.md).

## Submission Record (`F6` — BuildGood 2026 Freeze)

- **Launch Site (Front Door):** https://final-third-launch.drivethecommunity.workers.dev
- **Public Judge URL (Zero Login):** https://final-third-public-pwa.drivethecommunity.workers.dev
- **Direct Judge Preview 3 AM Watch (Zero DB Writes):** https://final-third-public-pwa.drivethecommunity.workers.dev/?preview=3am
- **Ops PWA (Cloudflare Access Gated) & Read-Only Judge Showcase:** https://final-third-ops-pwa.drivethecommunity.workers.dev/showcase (`302` Cloudflare Access gate + `Cache-Control: no-store`; unauthenticated `/ops/api/queue` returns `401`; read-only auditor showcase documented in [docs/evidence/M4/proof.md](./docs/evidence/M4/proof.md))
- **Demo Video (≤4 min, Approved Option 2 — `3m 29s` / `209.13s`, `1920×1080`, `Christopher` + `Hamdan`):** Verified in [docs/evidence/V5/proof.md](./docs/evidence/V5/proof.md) *(YouTube Unlisted URL populated upon owner upload to BuildGood portal)*
- **Frozen Release Tag:** `v1.0.2` (superseding `v1.0.1` with substantive plain-language Launch Site explanation & public-repo audit; see [GitHub Releases](https://github.com/jdtoon/drive-the-community/releases) & [wiki/Runbooks/Submission-Freeze.md](./wiki/Runbooks/Submission-Freeze.md))
- **Cloudflare Account (Pinned):** `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`)
- **Freeze / Unfreeze Procedure:** Do not merge to `main` or run **Promote Production** after `v1.0.2` until BuildGood winners are announced. Resume normal trunk development afterward by bumping to `1.1.0-dev`.
