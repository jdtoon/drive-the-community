import "@final-third/design-tokens/fonts.css";
import "@final-third/design-tokens/tokens.css";
import "./styles.css";

import { resolveLaunchLinks } from "./env-links.js";
import { mountHeroGlobe } from "./hero-globe.js";

function bindLinks(hostname: string): void {
  const links = resolveLaunchLinks(hostname);

  const linkTargets: ReadonlyArray<readonly [string, string]> = [
    ["public-pwa", links.publicPwaUrl],
    ["preview-watch", links.previewWatchUrl],
  ];

  for (const [key, href] of linkTargets) {
    const anchors = document.querySelectorAll<HTMLAnchorElement>(`a[data-cta="${key}"]`);
    for (const anchor of anchors) {
      anchor.href = href;
    }
  }

  const globeCanvas = document.querySelector<HTMLCanvasElement>('[data-role="hero-globe"]');
  if (globeCanvas) {
    mountHeroGlobe(globeCanvas);
  }
}

bindLinks(window.location.hostname);
