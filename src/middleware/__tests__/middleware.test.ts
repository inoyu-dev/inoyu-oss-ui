/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { middleware } from '../middleware';

function run(path: string, token?: string) {
  const headers = token ? { cookie: `token=${token}` } : undefined;
  return middleware(new NextRequest(`http://localhost${path}`, { headers }));
}

describe('middleware login check', () => {
  it.each([
    '/api/cxs/profiles/search',
    '/api/cxs/profiles/x.js',
    '/api/cxs/rules/rule.png',
    '/api/cxs/profiles/search%3Fa.js',
    '/api/tenants/acme.txt',
  ])('rejects signed-out API call %s', (path) => {
    expect(run(path).status).toBe(401);
  });

  it.each(['/logo.svg', '/textures/noise.png', '/login', '/api/health'])('serves %s signed out', (path) => {
    const res = run(path);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('redirects signed-out pages to login', () => {
    expect(run('/profiles').headers.get('location')).toContain('/login?next=%2Fprofiles');
  });

  it('lets signed-in API calls through', () => {
    expect(run('/api/cxs/profiles/x.js', 'session').headers.get('x-middleware-next')).toBe('1');
  });
});
