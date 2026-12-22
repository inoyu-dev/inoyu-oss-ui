import { sign } from 'jsonwebtoken';
import { getUnomiConfig } from '@/lib/unomi-config';
import axios from 'axios';
import { DecodedToken } from '@/lib/api-auth';
import { createHandler } from '@/lib/api-middleware';
import { getTenantUiCapabilities, hasAnyTenants } from '@/lib/tenant-bootstrap';
import { verifyAdminCredentials as verifyAdminCredentialsFromEnv } from '@/lib/admin-credentials';
import { getJwtSecret } from '@/lib/auth-security';
import { needsFirstRunSetup } from '@/lib/bootstrap-admin';
import {
  isTenantLoginAvailable,
  verifyOperatorCredentials,
} from '@/lib/operator-directory';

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
  return verifyAdminCredentialsFromEnv(email, password);
}

/**
 * Lab hatch: TENANT_AUTH_PASSWORD still allows a shared secret.
 * TENANT_AUTH_USERS is imported once into the operator directory.
 */
function passwordMatchesConfigured(_tenantId: string, _email: string, password: string): boolean {
  const shared = process.env.TENANT_AUTH_PASSWORD;
  return Boolean(shared && shared.length > 0 && password === shared);
}

async function verifyTenantUserCredentials(
  tenantId: string,
  email: string,
  password: string
): Promise<{ valid: boolean; message?: string; role?: string }> {
  const directoryUser = verifyOperatorCredentials(email, password, {
    loginType: 'tenant',
    tenantId,
  });
  if (!directoryUser && !passwordMatchesConfigured(tenantId, email, password)) {
    if (!isTenantLoginAvailable()) {
      return {
        valid: false,
        message:
          'Tenant login is not configured. Add a tenant user, or set TENANT_AUTH_PASSWORD or TENANT_AUTH_USERS.',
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
      headers: { 'X-Unomi-Tenant-Id': 'system' },
    });

    const tenant = response.data;
    if (!tenant || !tenant.tenantId) {
      return { valid: false };
    }

    return { valid: true, role: directoryUser?.role };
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
        tenantAuthConfigured: isTenantLoginAvailable(),
        tenantsExist,
        needsSetup: needsFirstRunSetup(),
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
        const message = !tenantsExist
          ? 'No tenants exist yet. Sign in as System Admin to create a tenant.'
          : 'Tenant login is not configured. Sign in as System Admin.';
        return res.status(403).json({
          success: false,
          message,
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
          role: result.role,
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
      getJwtSecret(),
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
