## Linked Issue
Closes #<issue-number> (Key: `XX`)

## Single Outcome Delivered
<!-- One concise sentence describing the observable user or platform outcome. -->

## Changes
- 

## Verification & Proof
- [ ] `pnpm check:all` passed locally (`version-drift`, `wiki-links`, `bloat`, `lint`, `typecheck`, `test`)
- [ ] Crucial invariant tests added/updated
- [ ] Matching `wiki/` documentation updated (if runtime/architecture/UX changed)
- [ ] Redacted Playwright MCP / Cloudflare proof attached to the linked issue (environment + tested SHA)

## Deployment & Rollback Impact
- **Target environment after merge:** Staging (automatic on `main` merge)
- **Production promotion:** Separate manual `workflow_dispatch` with pinned SHA
- **Migrations / Breaking changes:** None / Describe below
