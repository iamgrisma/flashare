declare const HTMLRewriter: any;

interface Env {
  ASSETS?: {
    fetch: typeof fetch;
  };
}

interface PagesContext<E> {
  request: Request;
  env: E;
  next: (input?: Request) => Promise<Response>;
  waitUntil?: (p: Promise<unknown>) => void;
}

const PROD_HOST_REGEX = /^(?:(?:www\.)?share|flashare)\.topnepali\.com$/i;
const BLOCKED_BOT_REGEX = /ShapBot|Bytespider|CCBot|GPTBot|ClaudeBot|DataForSeoBot|Scrapy|MJ12bot|DotBot|PetalBot|Amazonbot|SERankingBacklinksBot|AhrefsBot|SemrushBot|Baiduspider|YandexBot|SeekportBot|BLEXBot|ZoominfoBot|CriteoBot|MegaIndex/i;
const NOINDEX_HEADER = 'noindex, nofollow, noarchive, nosnippet';
const VALID_SPA_PATHS = new Set(['/', '/chat', '/privacy', '/terms', '/about', '/contact', '/privacy-policy', '/terms-of-service']);
const ROOM_CODE_PATH = /^\/[2-9A-HJ-NP-Z]{5}$/i;

function getEffectiveHost(req: Request, url: URL): string {
  const fwd = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.hostname || '';
  return fwd.split(',')[0].trim().split(':')[0].toLowerCase();
}

function isolatePreviewHtml(res: Response): Response {
  if (typeof HTMLRewriter !== 'undefined') {
    return new HTMLRewriter()
      .on('meta[name="robots"], meta[name="googlebot"], link[rel="canonical"], meta[property="og:url"], meta[name="google-adsense-account"], script[src*="adsbygoogle"], script[data-ads-governance], ins.adsbygoogle', {
        element(el: any) { el.remove(); }
      })
      .on('head', {
        element(el: any) {
          el.append('<meta name="robots" content="noindex, nofollow, noarchive, nosnippet" /><meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet" />', { html: true });
        }
      })
      .transform(res);
  }
  return res;
}

export const onRequest = async (context: PagesContext<Env>): Promise<Response> => {
  const url = new URL(context.request.url);
  const reqHost = getEffectiveHost(context.request, url);
  const isProd = PROD_HOST_REGEX.test(url.hostname) && PROD_HOST_REGEX.test(reqHost);
  const ua = context.request.headers.get('user-agent') || '';

  if (BLOCKED_BOT_REGEX.test(ua) && !url.pathname.startsWith('/sitemap')) {
    return new Response('Access Denied: Automated scraping prohibited.', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  if (!isProd && url.pathname === '/robots.txt') {
    return new Response('User-agent: *\nDisallow: /\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': NOINDEX_HEADER,
      },
    });
  }

  if (!isProd && url.pathname === '/ads.txt') {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': NOINDEX_HEADER,
      },
    });
  }

  const pathname = url.pathname !== '/' ? url.pathname.replace(/\/+$/, '') : '/';
  const isProbe = /(\.php|\.asp|\.aspx|\.env|\.git|xmlrpc|cgi-bin|wp-login|wp-content|wp-includes)/i.test(pathname);
  if (isProbe) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=3600' },
    });
  }

  // Only serve root SPA HTML (fetching '/', NEVER '/index.html' which triggers Pages 308!) for known SPA paths & 5-char room codes
  const isSpaRoute = VALID_SPA_PATHS.has(pathname) || ROOM_CODE_PATH.test(pathname);
  const isDirectAssetOrApi = pathname.startsWith('/api/') || pathname === '/robots.txt';

  if (!isSpaRoute && !isDirectAssetOrApi) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': isProd ? 'public, max-age=60, s-maxage=300' : 'no-store',
        'X-Robots-Tag': isProd ? 'noindex, nofollow' : NOINDEX_HEADER,
      },
    });
  }

  let res: Response;
  if (isSpaRoute && context.env?.ASSETS) {
    res = await context.env.ASSETS.fetch(new Request(new URL('/', url.origin), { method: context.request.method === 'HEAD' ? 'HEAD' : 'GET' }));
  } else {
    res = await context.next();
  }

  const headers = new Headers(res.headers);
  const isHtml = (headers.get('content-type') || '').includes('text/html');
  if (!isProd) {
    headers.set('X-Robots-Tag', NOINDEX_HEADER);
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    headers.delete('CDN-Cache-Control');
    headers.delete('Cloudflare-CDN-Cache-Control');
    const out = new Response(context.request.method === 'HEAD' ? null : res.body, {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
    return (isHtml && context.request.method === 'GET') ? isolatePreviewHtml(out) : out;
  }

  if (isHtml && res.status === 200) {
    headers.set('Cache-Control', 'public, max-age=3600, s-maxage=31536000, stale-while-revalidate=604800');
    headers.set('CDN-Cache-Control', 'public, max-age=31536000');
    headers.set('Cloudflare-CDN-Cache-Control', 'max-age=31536000');
    return new Response(context.request.method === 'HEAD' ? null : res.body, {
      status: 200,
      statusText: res.statusText,
      headers,
    });
  }

  return res;
};
