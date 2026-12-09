# F5 Verification Proof — Private GitHub Wiki Mirror & Link Sync

- **Issue:** [#5](https://github.com/jdtoon/drive-the-community/issues/5)
- **Branch:** `feat/f5-wiki-sync`
- **Environment:** GitHub Private Repository (`jdtoon/drive-the-community`) + Local Node `v22` / Vitest
- **Release / Version:** `v0.1.0`

## 1. Private GitHub Wiki Entitlement Check

```text
$ gh repo view jdtoon/drive-the-community --json nameWithOwner,isPrivate,hasWikiEnabled
{"hasWikiEnabled":true,"isPrivate":true,"nameWithOwner":"jdtoon/drive-the-community"}

$ git ls-remote https://github.com/jdtoon/drive-the-community.wiki.git
20e2223cdf2a651c87d36ca5c029adb081c2d172	HEAD
20e2223cdf2a651c87d36ca5c029adb081c2d172	refs/heads/master
```

## 2. Deterministic Mirror & Live Push Output

`scripts/sync-wiki.mjs` flattens all `wiki/**/*.md` files into GitHub Wiki page names (e.g. `ADRs/001-cloudflare-platform.md` -> `ADRs-001-cloudflare-platform`), rewrites internal wiki links to `./<PageName>`, rewrites repo-relative links outside `wiki/` to `https://github.com/jdtoon/drive-the-community/blob/main/...`, and fails fast on any broken link or page-name collision.

```text
$ node scripts/sync-wiki.mjs
sync-wiki: prepared 16 pages with 0 broken links.
sync-wiki: dry-run complete (pass --push to mirror to GitHub Wiki).

$ node scripts/sync-wiki.mjs --push
sync-wiki: prepared 16 pages with 0 broken links.
sync-wiki: pushed 16 pages to GitHub Wiki (commit fc3a94e).
```

## 3. Automated Workflow

Added `.github/workflows/sync-wiki.yml` to automatically run `node scripts/sync-wiki.mjs --push` on `main` pushes touching `wiki/**`, `scripts/sync-wiki.mjs`, or `.github/workflows/sync-wiki.yml` (plus manual `workflow_dispatch`).

## 4. Workspace Verification

- `pnpm check:wiki-links` — green
- `pnpm check:all && pnpm build` — green (including `scripts/tests/sync-wiki.test.ts`)
