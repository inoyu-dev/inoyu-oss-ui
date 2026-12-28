export { middleware } from './src/middleware/middleware';

export const config = {
  // API routes always run the login check, even when the path ends like a static file.
  matcher: ['/api/:path*', '/((?!_next/static|_next/image|favicon.ico|favicon.svg|locales/|.*\\.(?:svg|png|jpe?g|gif|webp|ico|js|css|map|woff2?|ttf|txt)$).*)'],
};
