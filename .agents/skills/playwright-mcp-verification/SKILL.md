---
name: playwright-mcp-verification
description: Procedure for proving normal flows, failure states, narrow mobile viewports (320px/390px), offline PWA behavior, and accessibility using Playwright MCP browser walks instead of a standing E2E suite.
---

# Skill: Playwright MCP Verification & Redacted Proof

We do **not** maintain a brittle standing E2E suite. Instead, every UI/flow issue is verified with live Playwright MCP walks and documented with redacted proof.

## Required Viewport & State Matrix
1. **Narrow Mobile (`320×568` and `390×844`):** Verify zero horizontal overflow, thumb-reachable primary buttons, legible serif/Arabic typography, and working bottom sheets.
2. **Desktop (`1280×800`):** Verify 3D globe canvas responsiveness and Ops PWA desktop layout.
3. **Normal Flow + Failure States:** Prove happy path AND failure handling (soft-rejected PII/link, blocked spam, compassionate Crisis Care intercept, network timeout/offline fallback, 401/403 on unauthenticated Ops calls).
4. **Accessibility & Motion:** Verify keyboard `Tab` order, visible focus outlines, `aria-live` announcements for Ameen/Adab verdicts, and `prefers-reduced-motion: reduce`.
5. **Private Cache Isolation (`ops-pwa`):** Inspect Service Worker Cache Storage & HTTP headers to prove zero sensitive Ops responses are cached (`Cache-Control: no-store`).

## Capturing & Attaching Redacted Proof
1. Never capture real user secrets, cookies, JWTs, or Cloudflare API tokens in screenshots or console logs.
2. Save clean screenshots and a short `proof.md` summary under `docs/evidence/<KEY>/` stating:
   - Environment (`local` / `staging` / `production`)
   - Exact tested commit SHA
   - Viewports and scenarios exercised
   - Console/network error count (must be `0` unexpected errors)
3. Index the folder in `wiki/Evidence-Index.md` and link it in the GitHub issue closure comment.
