# Engineering Standards

Modeled directly on `C:\dev\mysentinel`:

1. **Functional TypeScript Core:** Domain logic (`solar-math`, `adab-rules`, `shard-router`) consists of small, pure functions with immutable inputs/outputs. Inject clocks (`now: () => Date`) and ID generators — never call `Date.now()` or `Math.random()` inside domain logic.
2. **Discriminated Unions Over Silent Fallbacks:** Return typed `Result<T, E>` or exhaustive discriminated unions (e.g., `AdabDecision`) guarded with `assertNever`. Throw `AppError` only for unexpected faults.
3. **Typed RPC & Binding Safety:** Every service-binding contract lives in `@final-third/rpc-types`. Every Wrangler config change is immediately followed by `wrangler types`.
4. **No File Bloat:** Every source file stays at or below 600 lines (`pnpm check:bloat`). Split handlers, DB queries, and UI components cleanly before growing large.
5. **Single Source of Truth:** Account IDs, worker names, D1 bindings, and version numbers live in `environments.json` and `package.json` (`pnpm check:version-drift`).
6. **Wiki-Mandatory PRs:** Any PR changing architecture, UX, bindings, or operational steps updates the matching `wiki/` file in the same PR (`pnpm check:wiki-links`).
7. **No Dependabot:** Dependency versions are explicitly pinned and upgraded deliberately.
