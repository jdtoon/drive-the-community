# P6 (#70): Globe night shadow and Thuluth rename

## Root cause
The strip was the last-third band. Its position was correct (checked against `computeNightWindow` every 5° of latitude on a December and a June date, agreeing within the 0.25° scan step). It looked wrong because it had hard outlines, stacked fills and a flat cut at 60°N, with no day/night shading to explain it. On the launch site it was also a fixed 44° slice about 10° too far east, on a globe without continents.

## Fix
Product Owner chose the night shadow with a pre-dawn glow, kept the spin, and asked for the rename to Thuluth in the same ticket.

## Verification
- `pnpm check:all && pnpm build`: pass.
- Local production builds, Playwright Chromium with a fixed clock, at 320×568, 390×844 and 1280×800, plus 1280×800 at 00:00 UTC and 14:30 UTC in December and 21:00 UTC in June: no horizontal overflow and no uncaught page errors. The local run had no API gateway, so "Arcs paused" is expected in these screenshots.
- Motion measured at 60 fps on both apps at 1280×800. The screenshots use `prefers-reduced-motion`.
- New tests in `packages/globe/tests/night-shade.test.ts`: the glow peaks inside the real last third, has no hard edge, and the night side is darker than the day side.

| | Before | After |
|---|---|---|
| App 320 | [before](./before-app-320.png) | [after](./after-app-320.png) |
| App 390 | [before](./before-app-390.png) | [after](./after-app-390.png) |
| App 1280 | [before](./before-app-1280.png) | [after](./after-app-1280.png) |
| Launch 1280 | [before](./before-launch-1280.png) | [after](./after-launch-1280.png) |

Also: [launch 320](./after-launch-320.png), [launch 390](./after-launch-390.png), [00:00 UTC](./after-app-00z.png), [14:30 UTC across the date line](./after-app-14z.png), [June](./after-app-jun.png).
