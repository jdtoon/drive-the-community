# D4 (#68): Declutter copy and design

## Change
Removed filler copy, badges, tickers and status pills from the launch site and Screens 01-07. One short line per screen, plain words, Arabic terms without adjectives. Makkah and Madinah controls are on the globe. Crisis Care keeps every helpline, and the AI check is explained under "How this works".

## Verification
- `pnpm check:all && pnpm build`: pass.
- Local production builds in isolated Chrome at 320x568, 390x844 and 1280x800: 0px horizontal overflow, 0 console or page errors, every checked tap target at least 44px.
- The primary action on Home is above the navigation at 320px.
- No dua was sent: write requests were mocked, and all dua text shown is sample text.

## Screenshots
Each image shows before and after at 320, 390 and 1280. "Before" is staging at `6d4902e`, before the #70 rename and globe change, so the images include that difference too.

[launch](./launch.png) · [home](./home.png) · [home preview](./home-preview.png) · [ameen](./ameen.png) · [ameen said](./ameen-said.png) · [compose](./compose.png) · [sent](./compose-sent.png) · [rejected](./compose-rejected.png) · [crisis](./compose-crisis.png) · [my duas empty](./my-duas-empty.png) · [qiyam](./qiyam.png) · [share](./share.png)

After only, because the "before" capture hit a mocked error: [held](./compose-held.png) · [my duas](./my-duas.png)
