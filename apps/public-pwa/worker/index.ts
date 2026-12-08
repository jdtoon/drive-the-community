import { hardenHeaders, isGatewayPath } from "./headers.js";

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  readonly ASSETS: Fetcher;
  readonly PUBLIC_GATEWAY: Fetcher;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const upstream = isGatewayPath(url.pathname)
      ? await env.PUBLIC_GATEWAY.fetch(request)
      : await env.ASSETS.fetch(request);
    if (upstream.status === 101) return upstream;
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: hardenHeaders(upstream.headers),
    });
  },
} satisfies { fetch(request: Request, env: WorkerEnv): Promise<Response> };
