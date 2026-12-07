import { onRequest } from '../functions/_middleware';
import { onRequestGet as sigGet, onRequestPost as sigPost, onRequestDelete as sigDel } from '../functions/api/signal';

export default {
  fetch(request: Request, env: any, ctx: any) {
    const nextHandler = (nextReq?: Request) => {
      const r = nextReq || request;
      const { pathname } = new URL(r.url);
      if (pathname === '/api/signal') {
        if (r.method === 'GET') return sigGet({ request: r, env });
        if (r.method === 'POST') return sigPost({ request: r, env });
        if (r.method === 'DELETE') return sigDel({ request: r, env });
      }
      return env.ASSETS.fetch(r);
    };

    return onRequest({
      request,
      env,
      next: nextHandler,
      waitUntil: typeof ctx?.waitUntil === 'function' ? ctx.waitUntil.bind(ctx) : undefined,
    });
  },
};
