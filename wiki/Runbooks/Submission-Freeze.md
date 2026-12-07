# Runbook: BuildGood 2026 Submission Freeze

> **Hard Deadline:** Sunday, 13 December 2026 at 11:59 PM EST (**Monday, 14 December 2026 at 06:59 Johannesburg time**)  
> **BuildGood Rule:** Submitted live app and code MUST stay frozen as they were at the deadline until winners are announced.

## Pre-Freeze Checklist (`F6`)
- [ ] All 28 MVP issues closed with linked redacted proof.
- [ ] `pnpm release:version 1.0.0`, `CHANGELOG.md` finalized, `pnpm check:all` green.
- [ ] Exact `main` SHA promoted to Production and tagged `v1.0.0`.
- [ ] Public Judge URL tested from a clean incognito mobile browser (no login wall, 3D globe renders smoothly, daytime send + AI Adab + Preview 3 AM Watch + Ameen + Qiyam + Share Card all verified).
- [ ] Safe Ops Judge Demo credentials / read-only audit walkthrough steps verified and documented.
- [ ] Demo video recorded (≤ **4 minutes**): problem → live 3D globe → AI Adab catching nonsense/PII/crisis live → Ameen ripple across time zones → Quiet Qiyam + optional LaunchGood tie-in → Social Good impact.
- [ ] BuildGood portal submission form completed with public URL, demo notes, video link, AI tools used, and build-week social links.

## Freeze & Unfreeze Procedure
- **Freeze:** Do not merge to `main` or run **Promote Production** after tagging `v1.0.0` until BuildGood announces winners. Any post-deadline exploration goes strictly to a separate non-deployed branch (`post-submission/...`).
- **Unfreeze:** After winners are announced, resume normal trunk-based development on `main` and bump to `1.1.0-dev`.
