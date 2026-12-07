# ADR-003: Two-Layer AI Adab Guardian, Crisis Intercept & Privacy

- **Status:** Accepted
- **Date:** 2026-12-07

## Context
An accountless public dua platform will rapidly degrade into spam, doxxing, sectarian arguments, or unsafe crisis posts without strict server-side moderation.

## Decision
Implement a mandatory **two-layer server-side pipeline** inside `services/guardian-service`:
1. **Layer 1 — Deterministic Pure TS (`@final-third/adab-rules`):** Instant checks rejecting URLs, phone numbers, email addresses, repetitive spam/flooding, invalid length (`<10` or `>180` chars), and flagging high-confidence self-harm/crisis phrases.
2. **Layer 2 — Cloudflare Workers AI Classifier:** Evaluates text against a strict JSON schema returning one of 4 total discriminated outcomes:
   - `approved` — sincere supplication; published to regional shard & globe.
   - `soft_rejected` — PII, commercial spam, profanity, hate, or off-topic nonsense; never stored in plaintext; returns kind, actionable guidance.
   - `flagged_review` — ambiguous/borderline adab; held hidden from public and queued in `apps/ops-pwa` for human moderator resolution.
   - `crisis_intercept` — acute distress/self-harm detected; **never published** and **never stored in plaintext**; returns warm private Care Sanctuary helpline resources immediately.

## Auditability Without Compromising Privacy
Every automated rejection, crisis intercept, and moderator decision appends an immutable row to `directory-audit-db` containing only: `event_id`, `timestamp`, `actor_type`, `decision`, `reason_code`, `rule_or_model_version`, `shard`, and `sha256(normalized_text)` — never raw rejected/crisis plaintext.
