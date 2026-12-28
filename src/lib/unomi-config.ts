import type { DecodedToken } from './api-auth';
import type { DeploymentType } from '@/config/feature-flags';
import { getDefaultFeatureFlags } from '@/config/feature-flags';
import {
  DEFAULT_DEPLOYMENT_TYPE,
  DEFAULT_UNOMI_PASSWORD,
  DEFAULT_UNOMI_URL,
  DEFAULT_UNOMI_USER,
  DEFAULT_UNOMI_VERSION,
} from '@/config/env-defaults';

/**
 * Configuration for connecting to Unomi CDP (version 3).
 * Supports both API key authentication and legacy system user authentication.
 */
export interface UnomiV3Config {
  /** Unomi version (should be '3' for V3) */
  version: string;
  /** Public API key for event collection endpoints */
  publicApiKey?: string;
  /** Private API key for administrative endpoints */
  privateApiKey?: string;
  /** Tenant ID for multi-tenant deployments */
  tenantId?: string;
  /** Base URL of the Unomi server */
  baseUrl: string;
  /** System username for legacy authentication */
  systemUser: string;
  /** System password for legacy authentication */
  systemPassword: string;
}

type RequestWithCookies = {
  cookies?: Partial<{ [key: string]: string }>;
  headers?: Partial<{ [key: string]: string | string[] | undefined }>;
};

interface TenantApiKeys {
  publicApiKey?: string;
  privateApiKey?: string;
}

interface CachedTenantKeys extends TenantApiKeys {
  expiresAt: number;
}

/** Server-side cache TTL for tenant API keys fetched via system credentials. */
const TENANT_KEY_CACHE_TTL_MS = 5 * 60 * 1000;

/** Longer TTL for keys explicitly generated/saved by on-prem tenant admin. */
const REMEMBERED_TENANT_KEY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const tenantKeyCache = new Map<string, CachedTenantKeys>();
const rememberedTenantKeys = new Map<string, CachedTenantKeys>();
let rememberedTenantKeysLoaded = false;

type PersistedTenantKeys = Record<
  string,
  { publicApiKey: string; privateApiKey: string }
>;

function tenantKeysPath(): string | null {
  if (typeof window !== 'undefined') {
    return null;
  }
  // Lazy require keeps this module safe for client bundles that only need supportsTenants.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path');
  const dir = process.env.INOYU_DATA_DIR?.trim() || path.join(process.cwd(), '.data');
  return path.join(dir, 'tenant-keys.json');
}

function loadRememberedTenantKeys(): void {
  if (rememberedTenantKeysLoaded || typeof window !== 'undefined') {
    return;
  }
  rememberedTenantKeysLoaded = true;
  const file = tenantKeysPath();
  if (!file) {
    return;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs');
    if (!fs.existsSync(file)) {
      return;
    }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as PersistedTenantKeys;
    for (const [tenantId, keys] of Object.entries(parsed || {})) {
      if (keys?.publicApiKey && keys?.privateApiKey) {
        rememberedTenantKeys.set(tenantId, {
          publicApiKey: keys.publicApiKey,
          privateApiKey: keys.privateApiKey,
          expiresAt: Number.MAX_SAFE_INTEGER,
        });
      }
    }
  } catch {
    // Ignore unreadable key files; login-as can regenerate.
  }
}

function persistRememberedTenantKeys(): void {
  const file = tenantKeysPath();
  if (!file) {
    return;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const payload: PersistedTenantKeys = {};
    rememberedTenantKeys.forEach((keys, tenantId) => {
      if (keys.publicApiKey && keys.privateApiKey) {
        payload[tenantId] = {
          publicApiKey: keys.publicApiKey,
          privateApiKey: keys.privateApiKey,
        };
      }
    });
    fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, {
      encoding: 'utf8',
      mode: 0o600,
    });
  } catch (error) {
    console.error('Failed to persist tenant API keys:', error instanceof Error ? error.message : error);
  }
}

function decodeSessionToken(req?: RequestWithCookies): DecodedToken | null {
  if (!req?.cookies) {
    return null;
  }

  const token = req.cookies.token;
  if (!token || !process.env.JWT_SECRET) {
    return null;
  }

  try {
    // Lazy import to avoid circular dependencies
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { verify } = require('jsonwebtoken');
    return verify(token, process.env.JWT_SECRET) as DecodedToken;
  } catch {
    return null;
  }
}

/**
 * Whether the session JWT should drive Unomi tenant isolation.
 * Includes tenant users and external sessions (Open CDP handoff, external-login).
 */
function shouldUseSessionTenantForUnomi(decoded: DecodedToken | null): boolean {
  if (!decoded?.tenantId) {
    return false;
  }
  if (!decoded.admin) {
    return true;
  }
  return decoded.external === true;
}

/**
 * Get tenant ID from JWT when the session is tenant-scoped for Unomi.
 */
export function getSessionTenantIdFromToken(req?: RequestWithCookies): string | null {
  const decoded = decodeSessionToken(req);
  if (!shouldUseSessionTenantForUnomi(decoded)) {
    return null;
  }
  return decoded!.tenantId!;
}

/**
 * Explicit tenant from API clients (harness, personalization.js, BFF).
 * Prefer over env defaults so CXS proxy does not fall back to system credentials.
 */
export function getTenantIdFromHeaders(req?: RequestWithCookies): string | null {
  if (!req?.headers) {
    return null;
  }
  const headers = req.headers as Record<string, string | string[] | undefined>;
  const raw = headers['x-tenant-id'] ?? headers['x-inoyu-tenant-id'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed || null;
}

function getCachedTenantKeys(tenantId: string): TenantApiKeys | null {
  const entry = tenantKeyCache.get(tenantId);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    tenantKeyCache.delete(tenantId);
    return null;
  }
  return {
    publicApiKey: entry.publicApiKey,
    privateApiKey: entry.privateApiKey,
  };
}

function setCachedTenantKeys(tenantId: string, keys: TenantApiKeys): void {
  tenantKeyCache.set(tenantId, {
    ...keys,
    expiresAt: Date.now() + TENANT_KEY_CACHE_TTL_MS,
  });
}

/**
 * Persist raw tenant API keys generated by on-prem tenant admin.
 * Unomi GET responses only include masked keys, so these must be remembered
 * after create/generate if login-as is to reuse them.
 */
export function rememberTenantApiKeys(
  tenantId: string,
  keys: { publicApiKey: string; privateApiKey: string }
): void {
  loadRememberedTenantKeys();
  rememberedTenantKeys.set(tenantId, {
    publicApiKey: keys.publicApiKey,
    privateApiKey: keys.privateApiKey,
    expiresAt: Number.MAX_SAFE_INTEGER,
  });
  setCachedTenantKeys(tenantId, keys);
  persistRememberedTenantKeys();
}

export function getRememberedTenantApiKeys(
  tenantId: string
): { publicApiKey: string; privateApiKey: string } | null {
  loadRememberedTenantKeys();
  const entry = rememberedTenantKeys.get(tenantId);
  if (!entry) {
    return null;
  }
  if (entry.expiresAt <= Date.now()) {
    rememberedTenantKeys.delete(tenantId);
    return null;
  }
  if (!entry.publicApiKey || !entry.privateApiKey) {
    return null;
  }
  return {
    publicApiKey: entry.publicApiKey,
    privateApiKey: entry.privateApiKey,
  };
}

function extractApiKeysFromTenant(tenant: {
  publicApiKey?: string;
  privateApiKey?: string;
  apiKeys?: Array<{ type?: string; keyType?: string; key?: string; revoked?: boolean }>;
}): TenantApiKeys | null {
  let publicApiKey = tenant.publicApiKey;
  let privateApiKey = tenant.privateApiKey;

  if (tenant.apiKeys && Array.isArray(tenant.apiKeys)) {
    for (const apiKey of tenant.apiKeys) {
      if (apiKey.revoked || !apiKey.key) {
        continue;
      }
      const keyType = apiKey.keyType || apiKey.type;
      if (keyType === 'PUBLIC') {
        publicApiKey = apiKey.key;
      } else if (keyType === 'PRIVATE') {
        privateApiKey = apiKey.key;
      }
    }
  }

  if (!publicApiKey || !privateApiKey) {
    return null;
  }

  return { publicApiKey, privateApiKey };
}

/**
 * Fetch tenant API keys from Unomi using system credentials.
 * IMPORTANT: server-side only; /cxs/tenants/* requires system credentials.
 */
async function fetchTenantApiKeys(tenantId: string): Promise<TenantApiKeys | null> {
  if (typeof window !== 'undefined') {
    console.warn('fetchTenantApiKeys should only be called server-side');
    return null;
  }

  try {
    // Bracket access so Turbopack/Next cannot inline these to undefined at build.
    const env = process.env;
    const baseUrl =
      env['UNOMI_URL'] || env['NEXT_PUBLIC_UNOMI_URL'] || DEFAULT_UNOMI_URL;
    const systemUser = process.env.UNOMI_USER || DEFAULT_UNOMI_USER;
    const systemPassword = process.env.UNOMI_PASSWORD || DEFAULT_UNOMI_PASSWORD;

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const axios = require('axios');
    const response = await axios.get(`${baseUrl}/cxs/tenants/${tenantId}`, {
      auth: {
        username: systemUser,
        password: systemPassword,
      },
      headers: { 'X-Unomi-Tenant-Id': 'system' },
    });

    return extractApiKeysFromTenant(response.data ?? {});
  } catch (error) {
    console.error(`Error fetching API keys for tenant ${tenantId}:`, error);
    return null;
  }
}

async function getTenantApiKeys(tenantId: string): Promise<TenantApiKeys | null> {
  const cached = getCachedTenantKeys(tenantId);
  if (cached?.publicApiKey && cached?.privateApiKey) {
    return cached;
  }

  const remembered = getRememberedTenantApiKeys(tenantId);
  if (remembered) {
    setCachedTenantKeys(tenantId, remembered);
    return remembered;
  }

  const keys = await fetchTenantApiKeys(tenantId);
  if (keys) {
    setCachedTenantKeys(tenantId, keys);
  }
  return keys;
}

// Lazy import to avoid circular dependencies
let getRuntimeConfig: (() => { publicApiKey?: string; privateApiKey?: string; tenantId?: string }) | null = null;

/**
 * Set the runtime config getter (called from tenant-initialization)
 */
export function setRuntimeConfigGetter(getter: () => { publicApiKey?: string; privateApiKey?: string; tenantId?: string }) {
  getRuntimeConfig = getter;
}

function getRuntimeTenantConfig(): { publicApiKey?: string; privateApiKey?: string; tenantId?: string } {
  return getRuntimeConfig ? getRuntimeConfig() : {};
}

function runtimeKeysApplyToTenant(tenantId: string | undefined): boolean {
  if (!tenantId) {
    return false;
  }
  const runtimeConfig = getRuntimeTenantConfig();
  return runtimeConfig.tenantId === tenantId;
}

/**
 * Get tenant context from request (for server-side use)
 * Checks for admin "login as tenant" context in cookies
 */
function parseTenantContextCookie(
  contextStr: string | undefined,
): { tenantId?: string; publicApiKey?: string; privateApiKey?: string; name?: string } | null {
  if (!contextStr) {
    return null;
  }
  try {
    try {
      return JSON.parse(contextStr);
    } catch {
      // Cookie may still be URI-encoded depending on the client/parser.
      return JSON.parse(decodeURIComponent(contextStr));
    }
  } catch {
    return null;
  }
}

export function getTenantContextFromRequest(req?: RequestWithCookies): { tenantId?: string; publicApiKey?: string; privateApiKey?: string; name?: string } | null {
  if (!req?.cookies) {
    return null;
  }

  // On-prem admin "login as tenant"
  const admin = parseTenantContextCookie(req.cookies['admin_tenant_context']);
  if (admin?.tenantId) {
    return admin;
  }

  // SaaS Open CDP handoff — carries plaintext Unomi keys (not re-readable from Unomi).
  const saas = parseTenantContextCookie(req.cookies['saas_tenant_context']);
  if (saas?.tenantId) {
    return saas;
  }

  return null;
}

export interface ParsedUnomiVersion {
  major: number;
  minor: number;
  patch: number;
  raw: string;
}

/**
 * Parse UNOMI_VERSION (e.g. "3", "3.0", "4.0.0-SNAPSHOT") into numeric parts.
 * Bare "3" is treated as 3.0.0.
 */
export function parseUnomiVersion(raw?: string): ParsedUnomiVersion {
  const value = (raw || process.env.UNOMI_VERSION || DEFAULT_UNOMI_VERSION).trim();
  const match = value.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) {
    return { major: 0, minor: 0, patch: 0, raw: value };
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2] || 0),
    patch: Number(match[3] || 0),
    raw: value,
  };
}

/** True when configured Unomi version is at least major.minor. */
export function isUnomiAtLeast(major: number, minor = 0): boolean {
  const parsed = parseUnomiVersion();
  if (parsed.major !== major) {
    return parsed.major > major;
  }
  return parsed.minor >= minor;
}

/**
 * Unomi 4.0+ supports multi-tenant APIs used by this UI.
 * Unomi &lt; 4.0 must not show tenant admin / switching UI.
 */
export function supportsTenants(): boolean {
  return isUnomiAtLeast(4, 0);
}

/**
 * Admin login-as context is only valid for Unomi 4.0+ on-prem (managed multi-tenant).
 * SaaS and pre-4.0 must ignore stale admin_tenant_context cookies.
 */
function isAdminTenantContextAllowed(): boolean {
  if (!supportsTenants()) {
    return false;
  }
  const explicit = process.env.TENANT_ADMIN_ENABLED;
  if (explicit === 'true') {
    return true;
  }
  if (explicit === 'false') {
    return false;
  }
  const deploymentType = (process.env.DEPLOYMENT_TYPE || DEFAULT_DEPLOYMENT_TYPE) as DeploymentType;
  return getDefaultFeatureFlags(deploymentType).tenantAdmin;
}

export function getUnomiConfig(req?: RequestWithCookies): UnomiV3Config {
  // Priority order for tenant context:
  // 1. Admin "login as tenant" context (on-prem tenant admin only)
  // 2. Session JWT tenantId (SaaS handoff / tenant users)
  // 3. Runtime config (startup initialization)
  // 4. Environment variables (legacy single-tenant only — ignored when tenant admin UI is on)

  const allowAdminTenantContext = isAdminTenantContextAllowed();

  let cookieTenantContext: { tenantId?: string; publicApiKey?: string; privateApiKey?: string; name?: string } | null = null;
  let sessionTenantId: string | null = null;

  if (req) {
    // Always prefer cookie context when present (on-prem admin OR SaaS handoff keys).
    cookieTenantContext = getTenantContextFromRequest(req);
    if (cookieTenantContext && !allowAdminTenantContext) {
      // On SaaS, only accept saas_tenant_context (admin cookie ignored).
      const saasOnly = parseTenantContextCookie(req.cookies?.['saas_tenant_context'] || undefined);
      cookieTenantContext = saasOnly;
    }
    sessionTenantId = getSessionTenantIdFromToken(req);
  } else if (typeof window !== 'undefined' && allowAdminTenantContext) {
    try {
      const contextStr = localStorage.getItem('admin_tenant_context');
      if (contextStr) {
        cookieTenantContext = JSON.parse(contextStr);
      }
    } catch {
      // Ignore parse errors
    }
  }

  const runtimeConfig = getRuntimeTenantConfig();
  // On-prem tenant admin: do not treat UNOMI_TENANT_ID as the active tenant —
  // admins must create/switch via /tenants + login-as.
  const envTenantId = allowAdminTenantContext ? undefined : process.env.UNOMI_TENANT_ID;
  const headerTenantId = req ? getTenantIdFromHeaders(req) : null;
  const remembered =
    cookieTenantContext?.tenantId || headerTenantId || sessionTenantId
      ? getRememberedTenantApiKeys(
          (cookieTenantContext?.tenantId || headerTenantId || sessionTenantId) as string,
        )
      : null;
  const tenantId =
    cookieTenantContext?.tenantId ||
    headerTenantId ||
    sessionTenantId ||
    runtimeConfig.tenantId ||
    envTenantId;

  const useRuntimeKeys = runtimeKeysApplyToTenant(tenantId);

  return {
    version: process.env.UNOMI_VERSION || DEFAULT_UNOMI_VERSION,
    publicApiKey:
      cookieTenantContext?.publicApiKey ||
      remembered?.publicApiKey ||
      (useRuntimeKeys ? runtimeConfig.publicApiKey : undefined),
    privateApiKey:
      cookieTenantContext?.privateApiKey ||
      remembered?.privateApiKey ||
      (useRuntimeKeys ? runtimeConfig.privateApiKey : undefined),
    tenantId,
    baseUrl:
      process.env['UNOMI_URL'] ||
      process.env['NEXT_PUBLIC_UNOMI_URL'] ||
      DEFAULT_UNOMI_URL,
    systemUser: process.env['UNOMI_USER'] || DEFAULT_UNOMI_USER,
    systemPassword: process.env['UNOMI_PASSWORD'] || DEFAULT_UNOMI_PASSWORD,
  };
}

/** True when Unomi major version is 3 or higher (includes 3.0 and 4.0+). */
export function isUnomiV3(): boolean {
  return isUnomiAtLeast(3, 0);
}

/**
 * True when V3 tenant credentials are available or can be resolved for this request.
 */
export function hasV3Credentials(req?: RequestWithCookies): boolean {
  const config = getUnomiConfig(req);
  if (!config.tenantId) {
    return false;
  }
  if (config.publicApiKey && config.privateApiKey) {
    return true;
  }

  if (req && typeof window === 'undefined') {
    const allowAdmin = isAdminTenantContextAllowed();
    const adminContext = allowAdmin ? getTenantContextFromRequest(req) : null;
    const decoded = decodeSessionToken(req);
    const headerTenant = getTenantIdFromHeaders(req);
    if (
      adminContext?.tenantId ||
      shouldUseSessionTenantForUnomi(decoded) ||
      headerTenant
    ) {
      // Keys are resolved server-side via /cxs/tenants/{id} (system auth).
      return true;
    }
    if (runtimeKeysApplyToTenant(config.tenantId)) {
      return true;
    }
  }

  const globalConfig = getUnomiConfig();
  return !!(globalConfig.publicApiKey && globalConfig.privateApiKey && globalConfig.tenantId);
}

async function resolveTenantKeys(
  config: UnomiV3Config,
  req?: RequestWithCookies,
): Promise<TenantApiKeys | null> {
  if (!config.tenantId) {
    return null;
  }

  if (config.publicApiKey && config.privateApiKey) {
    return {
      publicApiKey: config.publicApiKey,
      privateApiKey: config.privateApiKey,
    };
  }

  if (!req || typeof window !== 'undefined') {
    return null;
  }

  return getTenantApiKeys(config.tenantId);
}

export async function getAuthHeaders(endpoint: string, req?: RequestWithCookies): Promise<Record<string, string>> {
  const config = getUnomiConfig(req);

  if (!isUnomiV3()) {
    return {};
  }

  if (endpoint.includes('/context.json') || endpoint.includes('/eventcollector')) {
    if (config.publicApiKey) {
      return {
        'X-Unomi-Api-Key': config.publicApiKey,
      };
    }

    if (config.tenantId && req && typeof window === 'undefined') {
      const keys = await resolveTenantKeys(config, req);
      if (keys?.publicApiKey) {
        return {
          'X-Unomi-Api-Key': keys.publicApiKey,
        };
      }
    }
  }

  return {};
}

export async function getAuthCredentials(
  endpoint: string,
  req?: RequestWithCookies,
  options?: { trustedPublic?: boolean },
): Promise<{ username: string; password: string } | null> {
  const config = getUnomiConfig(req);

  if (!isUnomiV3()) {
    return {
      username: config.systemUser,
      password: config.systemPassword,
    };
  }

  const isPublicCollector = endpoint.includes('/context.json') || endpoint.includes('/eventcollector');
  if (!isPublicCollector || options?.trustedPublic) {
    if (config.privateApiKey && config.tenantId) {
      return {
        username: config.tenantId,
        password: config.privateApiKey,
      };
    }

    if (config.tenantId && req && typeof window === 'undefined') {
      const keys = await resolveTenantKeys(config, req);
      if (keys?.privateApiKey) {
        return {
          username: config.tenantId,
          password: keys.privateApiKey,
        };
      }
      // Do not fall back to system credentials for a tenant-scoped request —
      // that writes items into tenantId=system and breaks SaaS isolation.
      const headerTenant = getTenantIdFromHeaders(req);
      const sessionTenant = getSessionTenantIdFromToken(req);
      const cookieTenant = getTenantContextFromRequest(req)?.tenantId;
      if (headerTenant || sessionTenant || cookieTenant) {
        return null;
      }
    }

    return {
      username: config.systemUser,
      password: config.systemPassword,
    };
  }

  return null;
}

/**
 * Warm the server-side tenant key cache (e.g. after Open CDP handoff).
 * Failures are logged but do not block the caller.
 */
export async function prefetchTenantApiKeys(tenantId: string): Promise<void> {
  try {
    await getTenantApiKeys(tenantId);
  } catch (error) {
    console.warn(`Failed to prefetch API keys for tenant ${tenantId}:`, error);
  }
}
