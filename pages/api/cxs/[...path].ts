import axios, { AxiosError } from 'axios';
import { DEFAULT_DEPLOYMENT_TYPE } from '@/config/env-defaults';
import { getUnomiConfig, getAuthHeaders, getAuthCredentials, isUnomiV3, hasV3Credentials } from '@/lib/unomi-config';
import { getDefaultFeatureFlags, DeploymentType } from '@/config/feature-flags';
import { createHandler, APIError } from '@/lib/api-middleware';
import { requireAuthIfSaaS, verifyApiAuth } from '@/lib/api-auth';
import {
  assertCxsRequestIsolation,
  isUnomiSystemEndpoint,
  mustUseTenantUnomiCredentials,
} from '@/lib/cxs-request-guard';
import { readCxsProxyBody } from '@/lib/cxs-proxy-body';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createHandler({
  // Site ingest goes through the gateway. This catch-all is the admin BFF.
  handler: async (req, res) => {
    if (!requireAuthIfSaaS(req, res)) {
      return;
    }
    const { method } = req;
    const { path } = req.query;

    // Join the path segments to create the full path
    const fullPath = Array.isArray(path) ? path.join('/') : (path as string);
    const endpoint = `/cxs/${fullPath}`;
    const queryIndex = req.url?.indexOf('?') ?? -1;
    const incomingQuery = queryIndex >= 0 ? req.url!.slice(queryIndex + 1) : '';
    const forwardedParams = new URLSearchParams(incomingQuery);
    forwardedParams.delete('path');
    const queryString = forwardedParams.toString() ? `?${forwardedParams.toString()}` : '';

    assertCxsRequestIsolation(req, endpoint);

    // Check feature flags for restricted endpoints
    const deploymentType = (process.env.DEPLOYMENT_TYPE || DEFAULT_DEPLOYMENT_TYPE) as DeploymentType;
    const featureFlags = getDefaultFeatureFlags(deploymentType);

    if (
      (endpoint.includes('/groovy-actions') || endpoint.includes('/groovyActions')) &&
      !featureFlags.groovyActions
    ) {
      throw new APIError(403, 'Groovy Actions are not available in this deployment type');
    }

    // Get config with tenant context from request (for "login as tenant" support)
    const config = getUnomiConfig(req);

    // Determine authentication based on endpoint type and V3 configuration
    const isSystemEndpoint = isUnomiSystemEndpoint(endpoint);
    const isPublicEndpoint = endpoint.includes('/context.json') || endpoint.includes('/eventcollector');
    // Admin BFF calls with a session may bind profile IDs. Public trackers stay on the API key path.
    const isAuthenticated = Boolean(verifyApiAuth(req, res));
    const useTrustedContext = isPublicEndpoint && isAuthenticated;

    let auth: { username: string; password: string } | undefined;

    // Preserve the original Content-Type, including the multipart boundary.
    const contentType = req.headers['content-type'] || 'application/json';
    const headers: Record<string, string> = {
      'Content-Type': contentType,
    };

    if (isSystemEndpoint) {
      auth = {
        username: config.systemUser,
        password: config.systemPassword
      };
      headers['X-Unomi-Tenant-Id'] = 'system';
    } else if (isUnomiV3() && hasV3Credentials(req)) {
      if (isPublicEndpoint && !useTrustedContext) {
        const authHeaders = await getAuthHeaders(endpoint, req);
        Object.assign(headers, authHeaders);
      } else {
        const authCreds = await getAuthCredentials(endpoint, req, { trustedPublic: useTrustedContext });
        if (authCreds) {
          auth = authCreds;
          if (useTrustedContext && config.tenantId) {
            headers['X-Unomi-Tenant-Id'] = config.tenantId;
          }
        } else if (config.tenantId) {
          throw new APIError(
            401,
            'Tenant Unomi credentials unavailable. Re-open CDP from SaaS (handoff) and retry.',
          );
        }
      }
    } else if (mustUseTenantUnomiCredentials(endpoint)) {
      throw new APIError(
        401,
        'Tenant Unomi credentials unavailable. Re-open CDP from SaaS (handoff) and retry.',
      );
    } else {
      auth = {
        username: config.systemUser,
        password: config.systemPassword
      };
      headers['X-Unomi-Tenant-Id'] = config.tenantId || 'system';
    }

    if (
      ((mustUseTenantUnomiCredentials(endpoint) && !isPublicEndpoint) || useTrustedContext) &&
      !auth
    ) {
      throw new APIError(
        401,
        'Tenant Unomi credentials unavailable. Re-open CDP from SaaS (handoff) and retry.',
      );
    }

    try {
      const axiosConfig: {
        method: string;
        url: string;
        data?: unknown;
        headers: Record<string, string>;
        auth?: { username: string; password: string };
        timeout: number;
      } = {
        method: method ?? 'GET',
        url: `${config.baseUrl}${endpoint}${queryString}`,
        headers,
        // Prevent UI spinners from hanging forever when Unomi/auth misbehaves.
        timeout: 15_000,
      };

      if (method !== 'GET' && method !== 'HEAD') {
        const payload = await readCxsProxyBody(req, contentType);
        if (payload !== undefined) {
          axiosConfig.data = payload;
        }
      }

      if (auth) {
        axiosConfig.auth = auth;
      }

      const response = await axios(axiosConfig);

      // HTTP 204 and empty 200 bodies should not be JSON-encoded.
      if (response.status === 204 || response.data === '' || response.data == null) {
        return res.status(response.status).end();
      }

      return res.status(response.status).json(response.data);
    } catch (error: unknown) {
      const axiosError = error as AxiosError<{ error?: string }>;
      const status = axiosError.response?.status ?? 500;

      // HTTP 204 (No Content) should not have a body
      if (status === 204) {
        return res.status(204).end();
      }

      const errorData = axiosError.response?.data ?? { error: 'Internal server error' };
      if (status === 401 || status === 403) {
        console.warn(
          `CXS ${method ?? 'GET'} ${endpoint} rejected (${status}) for tenant ${config.tenantId ?? 'none'}`
        );
      }
      return res.status(status).json(errorData);
    }
  }
});
