import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PAGE_PREFIXES = ['/login', '/setup', '/auth/handoff'];
const PUBLIC_STATIC_FILE = /\.(?:svg|png|jpe?g|gif|webp|ico|js|css|map|woff2?|ttf|txt)$/i;

const PUBLIC_API_PREFIXES = [
  '/api/auth',
  '/api/health',
  '/api/consent/public',
  '/api/proxy/',
  '/api/personalization/resolve',
  '/api/personalization/mobile',
  '/api/personalize',
  '/api/webhooks',
  '/api/channels/',
  '/api/ab-testing/assign',
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PAGE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return true;
  }
  if (pathname.startsWith('/api/')) {
    return PUBLIC_API_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
  }
  return PUBLIC_STATIC_FILE.test(pathname) || pathname.startsWith('/textures/') || pathname.startsWith('/locales/');
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token');
  if (token) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // API routes always run the login check, even when the path ends like a static file.
  matcher: ['/api/:path*', '/((?!_next/static|_next/image|favicon.ico|favicon.svg|locales/|.*\\.(?:svg|png|jpe?g|gif|webp|ico|js|css|map|woff2?|ttf|txt)$).*)'],
};
