import { createHandler } from '@/lib/api-middleware';

const EXPIRED = 'Thu, 01 Jan 1970 00:00:00 GMT';

function clearCookie(name: string, sameSite: 'Strict' | 'Lax'): string {
  return `${name}=; Path=/; Max-Age=0; Expires=${EXPIRED}; HttpOnly; SameSite=${sameSite}`;
}

/**
 * Logout endpoint - clears the session and any on-prem tenant context.
 */
export default createHandler({
  methods: ['GET', 'POST'],
  handler: async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    // Clear-Site-Data is applied with the response, including when a browser
    // drops Set-Cookie because another navigation starts immediately after.
    res.setHeader('Clear-Site-Data', '"cookies"');
    res.setHeader('Set-Cookie', [
      clearCookie('token', 'Strict'),
      clearCookie('admin_tenant_context', 'Lax'),
    ]);
    // 200 document, then a short delay. WebKit drops Set-Cookie if the next
    // navigation starts in the same turn as this response.
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.status(200).send(
        '<!doctype html><title>Signed out</title><script>setTimeout(function(){location.replace("/login")},1000)</script>'
      );
      return;
    }
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  },
});
