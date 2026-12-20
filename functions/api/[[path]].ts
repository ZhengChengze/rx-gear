interface CloudflarePagesEnv {
  BACKEND_URL?: string;
}

interface CloudflarePagesContext {
  request: Request;
  env: CloudflarePagesEnv;
}

export async function onRequest(context: CloudflarePagesContext): Promise<Response> {
  const backendUrl = (context.env.BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (!backendUrl) {
    return new Response(
      JSON.stringify({
        error:
          'BACKEND_URL is not configured in Cloudflare Pages environment variables. Point it to your running RX Gear Node backend URL.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const incoming = new URL(context.request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, `${backendUrl}/`);

  const headers = new Headers(context.request.headers);
  headers.delete('host');

  const init: RequestInit = {
    method: context.request.method,
    headers,
    redirect: 'manual',
  };

  if (context.request.method !== 'GET' && context.request.method !== 'HEAD') {
    init.body = context.request.body;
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
