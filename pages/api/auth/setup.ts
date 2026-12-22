import axios from 'axios';

import { createHandler } from '@/lib/api-middleware';
import { verifyAdminCredentials } from '@/lib/admin-credentials';
import { isSetupRequired } from '@/lib/auth-security';
import {
  changeBootstrapAdminPassword,
  getBootstrapAdminEmail,
  markSetupCompleted,
  needsFirstRunSetup,
  readBootstrapAdmin,
} from '@/lib/bootstrap-admin';
import { getTenantUiCapabilities, hasAnyTenants } from '@/lib/tenant-bootstrap';
import { getUnomiConfig, rememberTenantApiKeys } from '@/lib/unomi-config';
import {
  generateTenantApiKeys,
  systemAuthConfig,
  toUnomiTenantRequest,
  type UnomiTenant,
} from '@/lib/tenant-api';
import { DEFAULT_ADMIN_PASSWORD } from '@/config/env-defaults';
import { createOperator, directoryHasUsers } from '@/lib/operator-directory';

const MIN_PASSWORD_LENGTH = 8;

async function unomiConnected(): Promise<boolean> {
  try {
    const config = getUnomiConfig();
    const response = await axios.get(`${config.baseUrl}/cxs/cluster`, {
      auth: {
        username: config.systemUser,
        password: config.systemPassword,
      },
      headers: { 'X-Unomi-Tenant-Id': 'system' },
      timeout: 5000,
    });
    return response.status >= 200 && response.status < 300;
  } catch {
    return false;
  }
}

export default createHandler({
  methods: ['GET', 'POST'],
  handler: async (req, res) => {
    const tenantsExist = await hasAnyTenants();
    const caps = getTenantUiCapabilities(tenantsExist);
    const connected = await unomiConnected();

    if (req.method === 'GET') {
      return res.status(200).json({
        needsSetup: needsFirstRunSetup(),
        setupRequired: isSetupRequired(),
        unomiConnected: connected,
        tenantsExist,
        supportsTenants: caps.supportsTenants,
        showTenantAdminUi: caps.showTenantAdminUi,
        adminEmail: getBootstrapAdminEmail(),
        passwordChanged: readBootstrapAdmin() !== null,
      });
    }

    if (!needsFirstRunSetup()) {
      return res.status(409).json({ success: false, message: 'Setup is already complete' });
    }

    const body = req.body as {
      email?: string;
      currentPassword?: string;
      newPassword?: string;
      tenantId?: string;
      tenantName?: string;
    };

    const email = body.email?.trim() || getBootstrapAdminEmail();
    const currentPassword = body.currentPassword || '';
    const newPassword = body.newPassword || '';

    if (!verifyAdminCredentials(email, currentPassword)) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (!connected) {
      return res.status(503).json({ success: false, message: 'Unomi is not reachable' });
    }

    if (newPassword) {
      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return res.status(400).json({
          success: false,
          message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
        });
      }
      if (newPassword === DEFAULT_ADMIN_PASSWORD || newPassword === currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Choose a new password that is not the bootstrap default',
        });
      }
    } else if (!readBootstrapAdmin()) {
      return res.status(400).json({
        success: false,
        message: 'Set a new admin password to finish setup',
      });
    }

    if (caps.supportsTenants && !(await hasAnyTenants())) {
      const tenantId = body.tenantId?.trim();
      if (!tenantId) {
        return res.status(400).json({
          success: false,
          message: 'Tenant ID is required',
        });
      }
      const { config, auth, headers } = systemAuthConfig();
      try {
        await axios.post<UnomiTenant>(
          `${config.baseUrl}/cxs/tenants`,
          toUnomiTenantRequest({
            requestedId: tenantId,
            name: body.tenantName?.trim() || tenantId,
          }),
          { auth, headers }
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to create tenant';
        return res.status(502).json({ success: false, message });
      }
      try {
        const keys = await generateTenantApiKeys(tenantId);
        rememberTenantApiKeys(tenantId, keys);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to generate tenant API keys';
        return res.status(502).json({ success: false, message });
      }
    }

    if (newPassword) {
      changeBootstrapAdminPassword(email, newPassword);
      if (!directoryHasUsers()) {
        createOperator({
          email,
          password: newPassword,
          role: 'system_admin',
        });
      }
    }

    if (!readBootstrapAdmin()) {
      return res.status(400).json({
        success: false,
        message: 'Set a new admin password to finish setup',
      });
    }

    markSetupCompleted();
    return res.status(200).json({ success: true });
  },
});
