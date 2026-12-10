# Shared Packages (`packages/`)

Pure functional TypeScript libraries shared across Workers and PWAs. Every package enforces injected clocks/IDs and zero hidden network/storage side effects:

- `packages/design-tokens` (`D3`) — Locked colour, typography, spacing, motion, and OLED contrast tokens
- `packages/ui` (`D3`) — Accessible Svelte 5 primitives consuming `@final-third/design-tokens`
- `packages/globe` (`P1`, `P6`) — Canvas globe shared by `public-pwa` and `launch-site`: projection, landmasses, renderer, night shadow and pre-dawn glow
- `packages/solar-math` (`E1`) — Pure astronomy: Maghrib/Fajr/Last-Third windows, curved Earth band meridian, `.ics` generator
- `packages/adab-rules` (`M1`) — Pure deterministic PII/URL/phone/email/spam/crisis rules
- `packages/shard-router` (`C2`) — Deterministic longitude-to-shard mapping (`emea` | `apac` | `americas`)
- `packages/rpc-types` (`C3`) — Typed `WorkerEntrypoint` RPC contracts & discriminated-union Result types
- `packages/errors` (`C3`) — Named `AppError` taxonomy & safe HTTP/RPC error serialization
