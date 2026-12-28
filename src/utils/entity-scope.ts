import { isPlaceholderTenantId } from '@/utils/tenant-ids';
import { supportsTenants } from '@/lib/unomi-config';

/** Parse admin_tenant_context JSON and return tenantId only (never the raw blob). */
export function tenantIdFromAdminContext(): string | undefined {
  return adminTenantPreview()?.tenantId;
}

/** Tenant id and display name from local storage. Never returns API keys. */
export function adminTenantPreview(): { tenantId: string; name?: string } | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  const raw = localStorage.getItem('admin_tenant_context');
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(raw) as { tenantId?: string; name?: string };
    if (typeof parsed.tenantId !== 'string' || !parsed.tenantId) {
      return undefined;
    }
    return {
      tenantId: parsed.tenantId,
      name: typeof parsed.name === 'string' && parsed.name ? parsed.name : undefined,
    };
  } catch {
    return undefined;
  }
}

export function resolveEntityScope(opts: {
  existingScope?: string;
  userTenantId?: string;
  allowPlaceholderFallback?: boolean;
  placeholderFallback?: string;
}): string | undefined {
  const candidates = [opts.existingScope, opts.userTenantId, tenantIdFromAdminContext()];
  for (const candidate of candidates) {
    if (candidate && !isPlaceholderTenantId(candidate)) {
      return candidate;
    }
  }
  if (opts.allowPlaceholderFallback) {
    return opts.placeholderFallback ?? 'systemscope';
  }
  return undefined;
}

/**
 * Scope for create/edit forms.
 * Classic Unomi (!supportsTenants): allow systemscope / UNOMI_TENANT_ID.
 * Tenant-aware: require a real tenant id.
 */
export function resolveFormEntityScope(opts: {
  existingScope?: string;
  userTenantId?: string;
}): string | undefined {
  const classicFallback =
    (typeof process !== 'undefined' && process.env.UNOMI_TENANT_ID?.trim()) || 'systemscope';
  return resolveEntityScope({
    ...opts,
    allowPlaceholderFallback: !supportsTenants(),
    placeholderFallback: classicFallback,
  });
}
