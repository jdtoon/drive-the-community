# AGENTS.md — AI Engineering & Multi-Session Operating Guide

This file defines **how AI agents and humans design, code, verify, hand off, and ship** inside `jdtoon/drive-the-community` (**The Final Third / Thuluth**).

> **Canonical documentation lives in [wiki/Home.md](./wiki/Home.md).** Update the matching wiki page in the same PR whenever architecture, runtime behavior, UX, or operational controls change.

---

## 1. Mandatory Session Start Ritual

Before touching a single file in a fresh session:
1. Read [README.md](./README.md) and [wiki/Roadmap.md](./wiki/Roadmap.md).
2. Check open GitHub issues:
   - First check for interrupted work: `gh issue list --label "status:handoff" --state open`
   - Otherwise pick an unblocked ready ticket: `gh issue list --label "status:ready" --state open`
3. **Claim the issue before coding:** Read [issue-pickup-and-handoff/SKILL.md](./.agents/skills/issue-pickup-and-handoff/SKILL.md), verify all `Blocked by` dependencies are closed, swap `status:ready` → `status:in-progress`, and leave a brief claim comment with branch name.
4. Create a short-lived branch from latest `main`: `git checkout -b <type>/<key>-<slug>` (e.g. `feat/e1-solar-math`).

---

## 2. Non-Negotiable Architecture & Security Rules

- **100% Cloudflare Runtime:** All Workers, Static Assets, D1, R2, Durable Objects, Workers AI, and Access run on Cloudflare Account `Drivethecommunity@junaidd.com's Account` (`5732073e8e2929e69b8ee7b47b5734fb`). Never deploy to any other account (`dfd8...` is a different account — double-check `environments.json`!).
- **100% Accountless Public PWA:** Never introduce accounts, emails, passwords, OAuth, or Quran ID into `apps/public-pwa`. Private ownership uses opaque on-device receipt tokens stored as `SHA-256` hashes in D1.
- **Zero Plaintext Retention on Safety Rejections:** Soft-rejected and crisis-intercepted dua text must **never** be persisted in plaintext in D1, R2, or logs. Log only hashed fingerprint, reason code, rule/model version, shard, and timestamp.
- **Typed Service-Binding RPC Only:** Internal services (`dua-service`, `guardian-service`, `night-hub-service`, `content-service`) must have **no public routes** (`workers_dev = false` in deployed envs). Gateways call only explicitly permitted `WorkerEntrypoint` methods typed in `@final-third/rpc-types`.
- **Single-Shard Consistency:** Every dua and its Ameen deduplication records stay on one regional D1 shard (`emea` | `apac` | `americas`) determined by `@final-third/shard-router`. Never span a write transaction across shards.
- **Regional Durable Objects:** Never create a single global Durable Object. Shard `NightBandHub` per region (`hub-emea`, `hub-apac`, `hub-americas`), use SQLite storage (`new_sqlite_classes`), and use the WebSocket Hibernation API.
- **Isolated Two-PWA Origins:** `apps/public-pwa` and `apps/ops-pwa` deploy as distinct Workers with separate manifests and service-worker scopes. `ops-gateway` validates Cloudflare Access JWT (`aud` + `iss`) server-side and returns `Cache-Control: no-store` on all sensitive endpoints.
- **Workers Defaults:**
  - Pinned `compatibility_date`: `2026-12-07`
  - `observability.enabled = true` and `observability.traces.enabled = true` on every Worker
  - Structured JSON logs scrubbed of tokens, dua text, and PII
  - Generate binding types with `wrangler types` after every binding change (never hand-drift `Env`)
- **No Dependabot:** Do not add `.github/dependabot.yml`. Dependency updates are deliberate and pinned.

---

## 3. Functional TypeScript Standards (Reference: `C:\dev\mysentinel`)

1. **Pure domain, thin adapters:** Keep astronomy (`solar-math`), moderation rules (`adab-rules`), shard routing (`shard-router`), and view-model transforms 100% pure. Inject clocks (`() => Date`), UUID/token generators, and I/O ports — never call `Date.now()` or `Math.random()` inside domain logic.
2. **Crypto-grade randomness only:** Never use `Math.random()` for receipt tokens, IDs, or security logic — use `crypto.getRandomValues()` / `crypto.randomUUID()` and Web Crypto timing-safe comparison for secrets.
3. **Total functions & discriminated unions:** Model expected business outcomes (e.g. `AdabDecision`, `AmeenResult`) as exhaustive discriminated unions with `assertNever`. Throw `AppError` only for unexpected faults.
4. **Single source of truth:** Never hardcode magic literals across files (shard names, categories, limits, design tokens, account IDs). Derive from typed constants or `environments.json`.
5. **600-line file ceiling:** Split files cleanly before they exceed 600 lines (`pnpm check:bloat` enforces this in CI).
6. **Zero raw hex in UI components:** Once `D3` lands, UI components consume `@final-third/design-tokens` CSS variables only.

---

## 4. Testing, Proof & Evidence Policy

- **Automated tests:** Keep Vitest suites focused on **crucial invariants** (solar astronomy edge cases, deterministic Adab/PII/crisis rules, shard routing, idempotent Ameens, SHA-256 receipt verification, Access JWT rejection).
- **Browser verification:** Do **not** build a brittle standing E2E suite. Instead, prove normal flows, failure states, narrow screens (`320px`, `390px`), desktop, offline shell, and accessibility using **Playwright MCP** browser walks ([playwright-mcp-verification/SKILL.md](./.agents/skills/playwright-mcp-verification/SKILL.md)).
- **Attach proof to every closed issue:** Every issue closure comment must cite the tested environment, commit SHA, `pnpm check:all` result, and redacted screenshots/outputs stored under `docs/evidence/<KEY>/` and indexed in [wiki/Evidence-Index.md](./wiki/Evidence-Index.md).

---

## 5. Interrupted Ticket Handoff Protocol

If a session must stop before closing a claimed ticket, **never leave silent uncommitted work**:
1. Commit WIP cleanly on the issue branch (prefix `wip(<KEY>): ...`) and push to origin.
2. Swap label `status:in-progress` → `status:handoff`.
3. Post a structured handoff comment on the GitHub issue with:
   - **Branch & Commit SHA**
   - **What Passed** (exact commands + outputs)
   - **Evidence Captured So Far**
   - **Exact Blocker / Open Question**
   - **Concrete Next Action** (first file + command for the next session)
