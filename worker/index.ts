interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: Fetcher;
  BACKEND_URL?: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const incoming = new URL(request.url);

    if (incoming.pathname.startsWith('/api/')) {
      const backendUrl = (env.BACKEND_URL || '').trim().replace(/\/+$/, '');
      if (!backendUrl) {
        return new Response(
          JSON.stringify({
            error:
              'BACKEND_URL is not set in Cloudflare Worker Runtime variables. Add BACKEND_URL pointing to your running RX Gear Node backend.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      const target = new URL(`${incoming.pathname}${incoming.search}`, `${backendUrl}/`);
      const headers = new Headers(request.headers);
      headers.delete('host');

      const init: RequestInit = {
        method: request.method,
        headers,
        redirect: 'manual',
      };

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      try {
        const upstream = await fetch(target.toString(), init);
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: upstream.headers,
        });
      } catch (err: any) {
        return new Response(
          JSON.stringify({
            error: `Failed to reach RX Gear backend: ${err?.message || 'Network error'}`,
          }),
          {
            status: 502,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};
