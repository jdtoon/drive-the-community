# Multi-Session Issue Claim & Handoff Protocol

Because build week spans multiple AI and human sessions, GitHub issues are the live coordination ledger.

## Claiming an Unblocked Issue
1. Confirm every issue listed under **Depends On** is closed on `main`.
2. Inspect open issues labeled `status:handoff` first (finish interrupted work before starting parallel tickets) or `status:ready`.
3. Update labels: remove `status:ready` (or `status:handoff`), add `status:in-progress`.
4. Post a claim comment stating the branch name (`feat/<key>-<slug>` or `fix/<key>-<slug>`) and base `main` SHA.

## Closing a Completed Issue
1. Ensure PR is squash-merged into `main` with green `CI Verify`.
2. Attach redacted proof (command logs, Cloudflare outputs, and/or Playwright MCP screenshots under `docs/evidence/<KEY>/`) + tested commit SHA + environment to the issue comment and [Evidence-Index.md](../Evidence-Index.md).
3. Close the issue and mark any newly unblocked downstream issues from `status:blocked` → `status:ready`.

## Interrupted Ticket Handoff (Mandatory When Stopping Mid-Ticket)
1. Push WIP commit(s) to the issue branch (`wip(<KEY>): <summary>`).
2. Swap label `status:in-progress` → `status:handoff`.
3. Comment with the exact 6-part handoff block:
   - **Branch:** `<branch-name>`
   - **Commit SHA:** `<sha>`
   - **What Passed:** `<checks/tests verified>`
   - **Evidence So Far:** `<paths or outputs>`
   - **Blocker / Open Question:** `<exact blocker or None>`
   - **Next Action:** `<exact first file and command to run>`
