---
name: issue-pickup-and-handoff
description: Mandatory procedure for claiming an unblocked GitHub issue, working on a short-lived trunk branch, attaching proof on closure, or handing off an interrupted ticket cleanly to the next session.
---

# Skill: Issue Pickup & Interrupted Handoff

## 1. Pick & Claim an Unblocked Ticket
1. Check interrupted tickets first:
   ```bash
   gh issue list --repo jdtoon/drive-the-community --label "status:handoff" --state open
   ```
2. Otherwise list ready unblocked tickets:
   ```bash
   gh issue list --repo jdtoon/drive-the-community --label "status:ready" --state open
   ```
3. Inspect the target issue (`gh issue view <num>`) and confirm **every** issue in its `Depends On` list is `CLOSED`.
4. Claim it before writing code:
   ```bash
   gh issue edit <num> --remove-label "status:ready" --remove-label "status:handoff" --add-label "status:in-progress"
   gh issue comment <num> --body "Claimed on branch \`feat/<key>-<slug>\` from \`main\` (\`$(git rev-parse --short HEAD)\`)."
   git checkout main && git pull --ff-only
   git checkout -b feat/<key>-<slug>
   ```

## 2. Close With Verifiable Proof
1. Run `pnpm check:all && pnpm build` and any issue-specific Playwright MCP or Cloudflare checks.
2. Save redacted proof under `docs/evidence/<KEY>/` and add a row to `wiki/Evidence-Index.md`.
3. Open a small PR referencing `Closes #<num>`, wait for green `CI Verify`, and squash-merge to `main`.
4. Comment on `#<num>` with: tested environment, merged commit SHA, exact commands passed, and links to redacted proof.
5. Check downstream issues listed under `Unblocks`: if all their dependencies are now closed, swap `status:blocked` → `status:ready`.

## 3. Interrupted Handoff (Stop Cleanly)
If context, time, or an external blocker stops you mid-ticket:
```bash
git add -A && git commit -m "wip(<KEY>): <what is done so far>"
git push -u origin HEAD
gh issue edit <num> --remove-label "status:in-progress" --add-label "status:handoff"
```
Then post a comment on `#<num>` containing:
- **Branch & Commit SHA**
- **What Passed**
- **Evidence Captured**
- **Exact Blocker**
- **Next Action (first file + command for the resuming session)**
