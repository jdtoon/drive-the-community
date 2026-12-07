# Frontend PWAs (`apps/`)

Two strictly isolated SvelteKit PWAs deployed as separate Cloudflare Workers Static Assets origins:

- `apps/public-pwa` (`C4`, `P1`–`P5`) — Mobile-first, installable, **100% accountless** PWA for **The Final Third** (3D globe, Private Dua Composer, Night Watch Ameen Deck, My Private Duas, Quiet Qiyam, Zero-PII Share Card).
- `apps/ops-pwa` (`C4`, `M3`, `M4`) — Private Moderator PWA behind Cloudflare Access with separate manifest, isolated service-worker scope, and zero caching of sensitive API responses.
