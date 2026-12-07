# Evidence Index

Every closed GitHub issue links its redacted verification proof below (Playwright MCP screenshots/traces, Cloudflare command outputs, environment, and tested commit SHA). No raw secrets, tokens, or personal identifiers may ever be committed under `docs/evidence/`.

| Issue Key | GitHub # | Environment | Tested Release / Tag | Proof Artifact(s) | Status |
|---|---|---|---|---|---|
| `F1` | [#1](https://github.com/jdtoon/drive-the-community/issues/1) | Local / GitHub | `v0.1.0` | Private repo `jdtoon/drive-the-community`, pnpm workspace, Biome, TS base, SemVer gates (`pnpm check:all` green) | Verified |
| `F2` | [#2](https://github.com/jdtoon/drive-the-community/issues/2) | Local / GitHub | `v0.1.0` | `README.md`, `AGENTS.md`, canonical `wiki/`, 3 repo skills (`pnpm check:wiki-links` green) | Verified |
| `F4` | [#4](https://github.com/jdtoon/drive-the-community/issues/4) | GitHub | `v0.1.0` | 32 cross-linked issues (`#1`–`#32`), 16 labels, 2 milestones & [Roadmap.md](./Roadmap.md) | Verified |
| `D1` | [#7](https://github.com/jdtoon/drive-the-community/issues/7) | Local / Browser | `v0.1.0` | Approved Direction B (*Obsidian Moonstone & Dawn Copper*), WCAG 2.1 AA audit, 390px & 1280px proof in [docs/evidence/D1/proof.md](../docs/evidence/D1/proof.md) & locked [Design-Direction.md](./Design-Direction.md) | Verified |
