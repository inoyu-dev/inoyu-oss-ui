import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_UNOMI_PASSWORD,
  DEFAULT_UNOMI_USER,
} from '@/config/env-defaults';

export function isTenantAuthConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const shared = env.TENANT_AUTH_PASSWORD?.trim();
  if (shared) {
    return true;
  }
  return Boolean(env.TENANT_AUTH_USERS?.trim());
}

export function isSecureAuthRequired(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.INOYU_REQUIRE_SECURE_AUTH === 'true' || env.INOYU_PACKAGED === 'true') {
    return true;
  }
  if (env.INOYU_ALLOW_DEV_DEFAULTS === 'true') {
    return false;
  }
  return false;
}

export function isSetupRequired(
  env: Record<string, string | undefined> = process.env
): boolean {
  return env.INOYU_REQUIRE_SETUP === 'true' || env.INOYU_PACKAGED === 'true';
}

export function getJwtSecret(
  env: Record<string, string | undefined> = process.env
): string {
  const secret = env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET is required');
  }
  return secret;
}

export function usingDefaultAdminCredentials(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.ADMIN_USERS?.trim()) {
    return false;
  }
  const email = env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const password = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  return email === DEFAULT_ADMIN_EMAIL && password === DEFAULT_ADMIN_PASSWORD;
}

export function usingDefaultUnomiCredentials(
  env: Record<string, string | undefined> = process.env
): boolean {
  const user = env.UNOMI_USER || DEFAULT_UNOMI_USER;
  const password = env.UNOMI_PASSWORD || DEFAULT_UNOMI_PASSWORD;
  return user === DEFAULT_UNOMI_USER && password === DEFAULT_UNOMI_PASSWORD;
}

export function assertAuthConfig(
  env: Record<string, string | undefined> = process.env
): void {
  getJwtSecret(env);
  if (!isSecureAuthRequired(env)) {
    return;
  }
  if (usingDefaultAdminCredentials(env)) {
    throw new Error(
      'Refusing default UI admin credentials. Set ADMIN_EMAIL and ADMIN_PASSWORD.'
    );
  }
  if (usingDefaultUnomiCredentials(env)) {
    throw new Error(
      'Refusing default Unomi credentials. Set UNOMI_USER and UNOMI_PASSWORD.'
    );
  }
}
