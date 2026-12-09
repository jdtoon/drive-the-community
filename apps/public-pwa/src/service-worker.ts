/// <reference lib="webworker" />
import { build, files, version } from "$service-worker";

declare const self: ServiceWorkerGlobalScope;

const CACHE = `ft-public-shell-${version}`;
// Static app shell, self-hosted fonts, and bundled offline Qiyam passages.
// Dynamic /api/* responses and receipt tokens are never cached.
const PRECACHE_URLS = Array.from(new Set([...build, ...files, "/index.html", "/"]));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map(async (url) => {
            const response = await fetch(url, { cache: "reload" });
            if (response.ok) {
              await cache.put(url, response);
            }
          }),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function handleNavigationRequest(request: Request): Promise<Response> {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      return networkResponse;
    }
  } catch {
    // Offline: fall back to precached SPA shell below.
  }

  const cache = await caches.open(CACHE);
  const cachedIndex = (await cache.match("/")) ?? (await cache.match("/index.html"));
  if (cachedIndex) {
    if (cachedIndex.redirected) {
      return new Response(cachedIndex.body, {
        status: cachedIndex.status,
        statusText: cachedIndex.statusText,
        headers: cachedIndex.headers,
      });
    }
    return cachedIndex;
  }

  return new Response("Offline — app shell not cached yet.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  if (PRECACHE_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) {
          void cache.put(request, response.clone());
        }
        return response;
      }),
    );
  }
});
