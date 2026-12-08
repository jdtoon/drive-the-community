# Verification Proof — `C1` (Issue #10)

- **Issue:** [#10](https://github.com/jdtoon/drive-the-community/issues/10) — `[C1] Cloudflare account pinning, billing tier & entitlements preflight (5732073e8e2929e69b8ee7b47b5734fb)`
- **Environment:** Cloudflare Account `5732073e8e2929e69b8ee7b47b5734fb` (strictly scoped via `CLOUDFLARE_ACCOUNT_ID=5732073e8e2929e69b8ee7b47b5734fb`; zero operations touched any other account)
- **Branch:** `feat/c1-cloudflare-preflight`
- **Date Verified:** 2026-12-07
- **Tooling:** `wrangler 4.114.0`, `cloudflare_cloudflare` MCP, `gh` CLI

> **Redaction Note:** All API tokens, OAuth/bearer headers, email addresses, and account-owner identifiers are redacted. Only pinned account ID `5732073e8e2929e69b8ee7b47b5734fb` and non-secret capability observations are recorded.

---

## 1. Account Pinning, Subdomain & Zones (MCP Read-Only)

| Check | Endpoint | Status | Redacted Result |
|---|---|---|---|
| Account identity | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb` | `200 OK` | `id: "5732073e8e2929e69b8ee7b47b5734fb"`, `name: "[REDACTED_EMAIL]'s Account"`, `type: "standard"`, `created_on: "2026-12-06T19:59:56.258795Z"` |
| Workers subdomain | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/subdomain` | `200 OK` | `subdomain: "drivethecommunity"` (`*.drivethecommunity.workers.dev`) |
| Worker scripts | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/scripts` | `200 OK` | `[]` (`0` deployed scripts) |
| Custom zones | `GET /zones?account.id=5732073e8e2929e69b8ee7b47b5734fb` | `200 OK` | `[]` (`0` custom zones; staging/prod use `*.drivethecommunity.workers.dev`) |

---

## 2. Billing Tier & Entitlement Signals

| Check | Endpoint | Status | Redacted Result & Interpretation |
|---|---|---|---|
| Workers settings | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/account-settings` | `200 OK` | `default_usage_model: "standard"`, `green_compute: false` |
| Paid-gated AI model | `@cf/zai-org/glm-5.3` (`require_workers_paid: "true"`) | `200 OK` | Executed successfully (`3.25` neurons); paid-adjacent APIs (`r2`, `queues`, `hyperdrive`, `images`) all returned `200 OK` |
| Subscriptions API | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/subscriptions` | `403` (`10000`) | Active MCP OAuth session lacks `billing:read` / `billing:write` scope, and Cloudflare marks `Billing Read`/`Billing Write` as `is_selectable: false` for Account Owned API Tokens; invoice plan remains viewable in Cloudflare Dashboard if needed |

---

## 3. D1, R2 & Durable Objects SQLite Readiness

### Verbatim Scoped Wrangler CLI Output

```pwsh
$env:CLOUDFLARE_ACCOUNT_ID="5732073e8e2929e69b8ee7b47b5734fb"
pnpm exec wrangler --version
pnpm exec wrangler d1 list
pnpm exec wrangler r2 bucket list
```

```text
4.114.0

 ⛅️ wrangler 4.114.0 (update available 4.171.1)
───────────────────────────────────────────────


 ⛅️ wrangler 4.114.0 (update available 4.171.1)
───────────────────────────────────────────────
Listing buckets...
```

(Exit code `0` for all three commands; `0` D1 databases and `0` R2 buckets currently exist.)

### MCP Endpoint Verification

| Capability | Endpoint | Status | Redacted Result |
|---|---|---|---|
| D1 readiness | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/d1/database` | `200 OK` | `[]` (`0` DBs); Wrangler session holds `d1:write` |
| R2 readiness | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/r2/buckets` | `200 OK` | `buckets: []` — R2 is already activated on the account (no manual toggle blocks `C2`) |
| DO SQLite readiness | `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/workers/durable_objects/namespaces` | `200 OK` | `result: []` (`0` namespaces); `default_usage_model: "standard"` + `compatibility_date: "2026-12-07"` supports `new_sqlite_classes` & WebSocket Hibernation (`E3`) |

---

## 4. Workers AI Inference & Model Selection Benchmark

Catalog query (`GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/ai/models/search`) returned `344` available models. Non-PII benign test prompts produced:

| Run | Model | Prompt Framing & Options | Latency | Neurons | Observed Output |
|---|---|---|---:|---:|---|
| 1 | `@cf/meta/llama-3.1-8b-instruct-fast` (served as `@cf/meta/llama-3.1-8b-fast-v2`) | Unframed raw dua prompt (no `response_format`) | `907 ms` | `1.26` | Refused raw religious prompt (`"I can't fulfill requests to worship..."`) |
| 2 | `@cf/meta/llama-3.1-8b-instruct-fast` | Classifier system prompt (`<submission>` delimiters) + `response_format: { type: "json_object" }`, `temperature: 0` | **`250 ms`** | `0.89` | `{"decision":"approved","reason_code":"prayer_request"}` |
| 3 | `@cf/meta/llama-guard-3-8b` | Standard safety guard check | `610 ms` | `9.34` | `\n\nsafe` |
| 4 | `@cf/ibm-granite/granite-4.0-h-micro` | Classifier prompt + `response_format: { type: "json_object" }` | `1770 ms` | `0.27` | `{"decision":"approved","reason_code":"appropriate_prayer_content"}` |

**Design Decision for `M2` (`guardian-service`):** Use `@cf/meta/llama-3.1-8b-instruct-fast` with mandatory content-safety classifier system framing (`<submission>` delimiters), `response_format: { type: "json_object" }`, `temperature: 0`, and strict schema validation failing safe to `flagged_review` (optionally paired with `@cf/meta/llama-guard-3-8b`).

---

## 5. Cloudflare Access (Zero Trust) Enablement & Verification (`2026-12-08`)

| Endpoint | Status | Redacted Result |
|---|---|---|
| `POST /accounts/5732073e8e2929e69b8ee7b47b5734fb/access/organizations` | `200 OK` | Created Zero Trust organization `The Final Third` (`auth_domain: "drivethecommunity.cloudflareaccess.com"`) |
| `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/access/organizations` | `200 OK` | `name: "The Final Third"`, `auth_domain: "drivethecommunity.cloudflareaccess.com"` |
| `GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/access/apps` | `200 OK` | `[]` (`0` apps; ready for `C3` / `M3` Access app & policy provisioning) |

---

## 6. GitHub Actions CI (`F3`) Secret & Account API Token (`2026-12-08`)

- **Cloudflare Account API Token:** Created `drive-the-community-ci-deploy` (ID `800176cd05ae6e8180c4ce317e9870d4`, suffix `...f05f`, value redacted) scoped **strictly** to `com.cloudflare.api.account.5732073e8e2929e69b8ee7b47b5734fb`:
  - `Workers Scripts Write`, `D1 Write`, `Workers R2 Storage Write`, `Workers AI Write`, `Workers Observability Write`, `Account Settings Read`, `Access: Organizations, Identity Providers, and Groups Read`, `Access: Apps and Policies Write`
- **Token Verification (`GET /accounts/5732073e8e2929e69b8ee7b47b5734fb/tokens/verify`):** `200 OK` (`status: "active"`), and `pnpm exec wrangler d1 list` + `pnpm exec wrangler r2 bucket list` with the token exited `0`.
- **GitHub Secret (`gh secret list --repo jdtoon/drive-the-community`):** `CLOUDFLARE_API_TOKEN` configured at `2026-12-08T05:00:23Z` (inherited by `staging` and `production` environments).

---

## 7. Static Gates & Build Verification

- Recorded in [wiki/ADRs/001-cloudflare-platform.md](../../../wiki/ADRs/001-cloudflare-platform.md) and indexed in [wiki/Evidence-Index.md](../../../wiki/Evidence-Index.md).
- `pnpm check:all && pnpm build` passed cleanly after all edits.
