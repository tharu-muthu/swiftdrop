import { next } from '@vercel/functions/middleware';

// Railway replaces X-Forwarded-Host with its own hostname. Preserve the browser
// origin in the standard Forwarded header before Vercel's external OAuth rewrite.
// Derive it from the actual request URL, never caller-supplied forwarding headers.
export default function middleware(request) {
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.set('forwarded', `proto=${url.protocol.slice(0, -1)};host="${url.host}"`);
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', url.protocol.slice(0, -1));
  headers.set('x-forwarded-port', url.port || (url.protocol === 'https:' ? '443' : '80'));
  headers.delete('x-forwarded-prefix');
  return next({ request: { headers } });
}

export const config = {
  matcher: ['/oauth2/:path*', '/login/oauth2/:path*'],
};
