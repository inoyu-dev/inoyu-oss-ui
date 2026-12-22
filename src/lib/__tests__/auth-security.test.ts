import {
  assertAuthConfig,
  getJwtSecret,
  isSecureAuthRequired,
  isTenantAuthConfigured,
  usingDefaultAdminCredentials,
  usingDefaultUnomiCredentials,
} from '../auth-security';

describe('auth-security', () => {
  it('detects tenant auth only when a secret is configured', () => {
    expect(isTenantAuthConfigured({})).toBe(false);
    expect(isTenantAuthConfigured({ TENANT_AUTH_PASSWORD: 'lab' })).toBe(true);
    expect(
      isTenantAuthConfigured({
        INOYU_DATA_DIR: '/tmp/inoyu-auth-security-missing',
        TENANT_AUTH_USERS: '{"acme|user@example.com":"imported-pass"}',
      })
    ).toBe(true);
  });

  it('requires JWT_SECRET', () => {
    expect(() => getJwtSecret({})).toThrow('JWT_SECRET is required');
    expect(getJwtSecret({ JWT_SECRET: 'abc' })).toBe('abc');
  });

  it('treats packaged installs as secure-auth required', () => {
    expect(isSecureAuthRequired({})).toBe(false);
    expect(isSecureAuthRequired({ INOYU_PACKAGED: 'true' })).toBe(true);
    expect(isSecureAuthRequired({ INOYU_REQUIRE_SECURE_AUTH: 'true' })).toBe(true);
  });

  it('refuses default credentials when secure auth is required', () => {
    expect(usingDefaultAdminCredentials({})).toBe(true);
    expect(usingDefaultUnomiCredentials({})).toBe(true);
    expect(() =>
      assertAuthConfig({
        JWT_SECRET: 'secret',
        INOYU_REQUIRE_SECURE_AUTH: 'true',
      })
    ).toThrow(/default UI admin/);
    expect(() =>
      assertAuthConfig({
        JWT_SECRET: 'secret',
        INOYU_REQUIRE_SECURE_AUTH: 'true',
        ADMIN_EMAIL: 'ops@example.com',
        ADMIN_PASSWORD: 'changed-password',
      })
    ).toThrow(/default Unomi/);
    expect(() =>
      assertAuthConfig({
        JWT_SECRET: 'secret',
        INOYU_REQUIRE_SECURE_AUTH: 'true',
        ADMIN_EMAIL: 'ops@example.com',
        ADMIN_PASSWORD: 'changed-password',
        UNOMI_USER: 'unomi',
        UNOMI_PASSWORD: 'changed-unomi',
      })
    ).not.toThrow();
  });
});
