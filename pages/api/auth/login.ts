import { sign } from 'jsonwebtoken';
import { getUnomiConfig } from '@/lib/unomi-config';
import axios from 'axios';
import { DecodedToken } from '@/lib/api-auth';
import { createHandler } from '@/lib/api-middleware';
import { getTenantUiCapabilities, hasAnyTenants } from '@/lib/tenant-bootstrap';
import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from '@/config/env-defaults';

interface LoginRequestBody {
  email: string;
  password: string;
  loginType?: 'admin' | 'tenant'; // Type of login
  tenantId?: string; // Required for tenant login
}

/**
 * Verify admin credentials
 * In production, this should check against a user database
 */
async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
  // TODO: Replace with actual admin user database check
  // For now, check against environment variables or a hardcoded admin
  const adminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

  return email === adminEmail && password === adminPassword;
}

/**
 * Verify tenant user credentials against configured passwords (fail closed).
 * TENANT_AUTH_USERS JSON: { "tenantId|email": "password", ... }
 * Or TENANT_AUTH_PASSWORD as a shared secret for any existing tenant + email.
 */
function passwordMatchesConfigured(tenantId: string, email: string, password: string): boolean {
  const usersRaw = process.env.TENANT_AUTH_USERS?.trim();
  if (usersRaw) {
    try {
      const users = JSON.parse(usersRaw) as Record<string, string>;
      const key = `${tenantId}|${email}`.toLowerCase();
      const alt = `${tenantId}|${email}`;
      const expected = users[key] ?? users[alt];
      return typeof expected === 'string' && expected.length > 0 && expected === password;
    } catch {
      return false;
    }
  }
  const shared = process.env.TENANT_AUTH_PASSWORD;
  if (shared && shared.length > 0) {
    return password === shared;
  }
  return false;
}

async function verifyTenantUserCredentials(
  tenantId: string,
  email: string,
  password: string
): Promise<{ valid: boolean; message?: string }> {
  if (!passwordMatchesConfigured(tenantId, email, password)) {
    if (!process.env.TENANT_AUTH_USERS && !process.env.TENANT_AUTH_PASSWORD) {
      return {
        valid: false,
        message:
          'Tenant login is not configured. Set TENANT_AUTH_PASSWORD or TENANT_AUTH_USERS.',
      };
    }
    return { valid: false };
  }

  try {
    const config = getUnomiConfig();
    const response = await axios.get(`${config.baseUrl}/cxs/tenants/${tenantId}`, {
      auth: {
        username: config.systemUser,
        password: config.systemPassword,
      },
    });

    const tenant = response.data;
    if (!tenant || !tenant.tenantId) {
      return { valid: false };
    }

    return { valid: true };
  } catch (error) {
    console.error('Error verifying tenant user credentials:', error);
    return { valid: false };
  }
}

export default createHandler({
  methods: ['GET', 'POST'],
  handler: async (req, res) => {
    // Bootstrap / login options for the login page (no auth required)
    if (req.method === 'GET') {
      const tenantsExist = await hasAnyTenants();
      const caps = getTenantUiCapabilities(tenantsExist);
      return res.status(200).json({
        allowTenantLogin: caps.allowTenantLogin,
        systemAdminOnly: caps.systemAdminOnly,
        supportsTenants: caps.supportsTenants,
        showTenantAdminUi: caps.showTenantAdminUi,
      });
    }

    const { email, password, loginType = 'admin', tenantId } = req.body as LoginRequestBody;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    let tokenPayload: DecodedToken | undefined;
    let isValid = false;

    if (loginType === 'admin') {
      // Admin login
      isValid = await verifyAdminCredentials(email, password);
      if (isValid) {
        tokenPayload = {
          email,
          admin: true,
        };
      }
    } else if (loginType === 'tenant') {
      // First login / no tenants yet: only system admin may sign in
      const tenantsExist = await hasAnyTenants();
      const caps = getTenantUiCapabilities(tenantsExist);
      if (!caps.allowTenantLogin) {
        return res.status(403).json({
          success: false,
          message: 'No tenants exist yet. Sign in as System Admin to create a tenant.',
        });
      }

      // Tenant user login
      if (!tenantId) {
        return res.status(400).json({ success: false, message: 'Tenant ID is required for tenant login' });
      }

      const result = await verifyTenantUserCredentials(tenantId, email, password);
      if (result.valid) {
        // Only store tenantId in JWT - API keys will be fetched on-demand using system credentials
        tokenPayload = {
          email,
          admin: false,
          tenantId,
        };
        isValid = true;
      } else if (result.message) {
        return res.status(503).json({ success: false, message: result.message });
      }
    } else {
      return res.status(400).json({ success: false, message: 'Invalid login type' });
    }

    if (!isValid || !tokenPayload) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = sign(
      tokenPayload,
      process.env.JWT_SECRET as string,
      { expiresIn: '24h' } // Extended expiration for better UX
    );

    // Set the token as an HTTP-only cookie
    const cookieOptions = [
      `token=${token}`,
      'HttpOnly',
      'Path=/',
      `Max-Age=${60 * 60 * 24}`, // 24 hours
      'SameSite=Strict',
      process.env.NODE_ENV === 'production' ? 'Secure' : '',
    ].filter(Boolean).join('; ');

    res.setHeader('Set-Cookie', cookieOptions);

    return res.status(200).json({
      success: true,
      user: {
        email: tokenPayload.email,
        admin: tokenPayload.admin || false,
        tenantId: tokenPayload.tenantId,
      }
    });
  },
});
