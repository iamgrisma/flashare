interface Env {
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
}

const CODE_REGEX = /^[A-Z0-9]{5}$/;
const MAX_PAYLOAD_BYTES = 65536;
const NO_STORE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = (url.searchParams.get('code') || '').trim().toUpperCase();
  const type = url.searchParams.get('type');

  if (!CODE_REGEX.test(code) || (type !== 'offer' && type !== 'answer')) {
    return new Response(JSON.stringify({ error: 'Valid 5-character code and offer/answer type required' }), {
      status: 400,
      headers: NO_STORE_HEADERS,
    });
  }

  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
    return new Response(JSON.stringify({ error: 'Signaling store unavailable' }), {
      status: 503,
      headers: NO_STORE_HEADERS,
    });
  }

  try {
    const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', `flash:${code}:${type}`]),
    });
    if (!res.ok) throw new Error('Upstream status ' + res.status);
    const result: any = await res.json();
    return new Response(JSON.stringify({ data: result.result ? JSON.parse(result.result) : null }), {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    console.error('[Signal GET Error]:', err);
    return new Response(JSON.stringify({ error: 'Failed to retrieve signaling payload' }), {
      status: 500,
      headers: NO_STORE_HEADERS,
    });
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  try {
    const body: any = await request.json();
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    const type = body?.type;
    const data = body?.data;
    const rawTtl = Number(body?.ttl);
    const ttl = Number.isFinite(rawTtl) ? Math.min(600, Math.max(60, Math.floor(rawTtl))) : 180;

    if (!CODE_REGEX.test(code) || (type !== 'offer' && type !== 'answer') || !data || typeof data !== 'object') {
      return new Response(JSON.stringify({ error: 'Valid 5-character code, offer/answer type, and payload required' }), {
        status: 400,
        headers: NO_STORE_HEADERS,
      });
    }

    const serialized = JSON.stringify(data);
    if (serialized.length > MAX_PAYLOAD_BYTES) {
      return new Response(JSON.stringify({ error: 'Signaling payload exceeds 64 KB limit' }), {
        status: 413,
        headers: NO_STORE_HEADERS,
      });
    }

    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      return new Response(JSON.stringify({ error: 'Signaling store unavailable' }), {
        status: 503,
        headers: NO_STORE_HEADERS,
      });
    }

    const res = await fetch(env.UPSTASH_REDIS_REST_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', `flash:${code}:${type}`, serialized, 'EX', ttl]),
    });
    if (!res.ok) throw new Error('Upstream status ' + res.status);
    const result: any = await res.json();
    return new Response(JSON.stringify({ success: true, result: result.result }), {
      status: 200,
      headers: NO_STORE_HEADERS,
    });
  } catch (err) {
    console.error('[Signal POST Error]:', err);
    return new Response(JSON.stringify({ error: 'Failed to store signaling payload' }), {
      status: 500,
      headers: NO_STORE_HEADERS,
    });
  }
};

export const onRequestDelete = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = (url.searchParams.get('code') || '').trim().toUpperCase();

  if (!CODE_REGEX.test(code)) {
    return new Response(JSON.stringify({ success: false, error: 'Valid 5-character code required' }), {
      status: 400,
      headers: NO_STORE_HEADERS,
    });
  }

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      await fetch(env.UPSTASH_REDIS_REST_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['DEL', `flash:${code}:offer`, `flash:${code}:answer`]),
      });
    } catch {}
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
};
