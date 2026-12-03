// @vitest-environment node
import { describe, expect, it } from 'vitest';
import middleware, { config } from '../../middleware.js';

describe('Vercel OAuth origin forwarding', () => {
  it.each(['/oauth2/authorization/google', '/login/oauth2/code/google?code=fixture&state=fixture'])(
    'preserves the public origin for %s without redirecting or consuming the callback', path => {
      const response = middleware(new Request(`https://swiftdrop-3ko7.vercel.app${path}`));
      expect(response.headers.get('x-middleware-next')).toBe('1');
      expect(response.headers.get('x-middleware-request-forwarded'))
        .toBe('proto=https;host="swiftdrop-3ko7.vercel.app"');
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('x-middleware-rewrite')).toBeNull();
    },
  );

  it('replaces spoofed forwarding headers and preserves the OAuth session cookie upstream', () => {
    const request = new Request('https://swiftdrop-3ko7.vercel.app/oauth2/authorization/google', {
      headers: {
        forwarded: 'proto=http;host=attacker.example',
        'x-forwarded-host': 'attacker.example',
        'x-forwarded-proto': 'http',
        'x-forwarded-port': '80',
        'x-forwarded-prefix': '/attacker',
        cookie: 'JSESSIONID=fixture-session',
      },
    });
    const response = middleware(request);
    expect(response.headers.get('x-middleware-request-forwarded'))
      .toBe('proto=https;host="swiftdrop-3ko7.vercel.app"');
    expect(response.headers.get('x-middleware-request-x-forwarded-host')).toBe('swiftdrop-3ko7.vercel.app');
    expect(response.headers.get('x-middleware-request-x-forwarded-proto')).toBe('https');
    expect(response.headers.get('x-middleware-request-x-forwarded-port')).toBe('443');
    expect(response.headers.get('x-middleware-request-x-forwarded-prefix')).toBeNull();
    expect(response.headers.get('x-middleware-request-cookie')).toBe('JSESSIONID=fixture-session');
    expect(response.headers.get('cookie')).toBeNull();
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('keeps preview requests on their real origin rather than impersonating production', () => {
    const response = middleware(new Request('https://preview.example.test/oauth2/authorization/google'));
    expect(response.headers.get('x-middleware-request-forwarded'))
      .toBe('proto=https;host="preview.example.test"');
  });

  it('runs only for OAuth entry and callback routes', () => {
    expect(config.matcher).toEqual(['/oauth2/:path*', '/login/oauth2/:path*']);
  });
});
