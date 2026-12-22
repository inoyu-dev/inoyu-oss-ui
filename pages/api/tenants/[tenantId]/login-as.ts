import type { NextApiResponse } from 'next';
import axios from 'axios';

import { createHandler, APIError } from '@/lib/api-middleware';
import {
  assertTenantAdminAccess,
  extractRawApiKeys,
  fromUnomiTenant,
  generateTenantApiKeys,
  rethrowUnomiError,
  systemAuthConfig,
  type UnomiTenant,
} from '@/lib/tenant-api';
import {
  getRememberedTenantApiKeys,
  rememberTenantApiKeys,
} from '@/lib/unomi-config';

type TenantKeys = { publicApiKey: string; privateApiKey: string };

const pendingTenantKeys = new Map<string, Promise<TenantKeys>>();

async function privateKeyAccepted(tenantId: string, privateApiKey: string): Promise<boolean | null> {
  const { config } = systemAuthConfig();
  try {
    const response = await axios.post(
      `${config.baseUrl}/cxs/profiles/search`,
      { condition: { type: 'matchAllCondition' }, offset: 0, limit: 1 },
      {
        auth: { username: tenantId, password: privateApiKey },
        headers: { 'Content-Type': 'application/json' },
        timeout: 8000,
        validateStatus: () => true,
      }
    );
    if (response.status === 401 || response.status === 403) {
      return false;
    }
    if (response.status >= 500) {
      return null;
    }
    return true;
  } catch {
    return null;
  }
}

function keysForLoginAs(tenantId: string, tenantBody: UnomiTenant): Promise<TenantKeys> {
  const pending = pendingTenantKeys.get(tenantId);
  if (pending) {
    return pending;
  }
  const created = (async () => {
    const remembered = getRememberedTenantApiKeys(tenantId) || extractRawApiKeys(tenantBody);
    if (remembered && (await privateKeyAccepted(tenantId, remembered.privateApiKey)) !== false) {
      rememberTenantApiKeys(tenantId, remembered);
      return remembered;
    }
    const keys = await generateTenantApiKeys(tenantId);
    rememberTenantApiKeys(tenantId, keys);
    return keys;
  })().finally(() => {
    pendingTenantKeys.delete(tenantId);
  });
  pendingTenantKeys.set(tenantId, created);
  return created;
}

export default createHandler({
  methods: ['POST'],
  handler: async (req, res: NextApiResponse) => {
    assertTenantAdminAccess(req);
    const { config, auth, headers } = systemAuthConfig();

    const { tenantId } = req.query;
    if (!tenantId || typeof tenantId !== 'string') {
      throw new APIError(400, 'Tenant ID is required');
    }

    try {
      const tenantResponse = await axios.get<UnomiTenant>(
        `${config.baseUrl}/cxs/tenants/${tenantId}`,
        { auth, headers }
      );
      const tenant = fromUnomiTenant(tenantResponse.data);
      const keys = await keysForLoginAs(tenantId, tenantResponse.data);

      // Cookie values must be URI-encoded — raw JSON quotes break browser/Next cookie parsing.
      const tenantContext = encodeURIComponent(
        JSON.stringify({
          tenantId: tenant.tenantId,
          publicApiKey: keys.publicApiKey,
          privateApiKey: keys.privateApiKey,
          name: tenant.name,
          switchedAt: new Date().toISOString(),
        })
      );
      res.setHeader('Set-Cookie', [
        `admin_tenant_context=${tenantContext}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax`,
      ]);

      return res.status(200).json({
        tenantId: tenant.tenantId,
        publicApiKey: keys.publicApiKey,
        privateApiKey: keys.privateApiKey,
        name: tenant.name,
      });
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      rethrowUnomiError(error, 'Failed to get tenant credentials');
    }
  },
});
