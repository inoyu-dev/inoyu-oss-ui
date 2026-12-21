import { mkdtempSync, rmSync } from 'fs';
import os from 'os';
import path from 'path';

import {
  closeOperatorDirectory,
  createOperator,
  hasEnabledTenantOperators,
  listOperators,
  updateOperator,
  verifyOperatorCredentials,
} from '../operator-directory';

describe('operator-directory', () => {
  let dataDir: string;
  const env = () => ({ INOYU_DATA_DIR: dataDir });

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(os.tmpdir(), 'inoyu-operators-'));
    closeOperatorDirectory();
  });

  afterEach(() => {
    closeOperatorDirectory();
    rmSync(dataDir, { recursive: true, force: true });
  });

  it('creates a tenant user and verifies login', () => {
    const created = createOperator(
      {
        email: 'Marketer@Example.com',
        password: 'long-enough',
        role: 'tenant_user',
        tenantId: 'acme',
      },
      env()
    );
    expect(created.email).toBe('marketer@example.com');
    expect(hasEnabledTenantOperators(env())).toBe(true);
    expect(
      verifyOperatorCredentials(
        'marketer@example.com',
        'long-enough',
        { loginType: 'tenant', tenantId: 'acme' },
        env()
      )?.id
    ).toBe(created.id);
    expect(
      verifyOperatorCredentials(
        'marketer@example.com',
        'wrong-password',
        { loginType: 'tenant', tenantId: 'acme' },
        env()
      )
    ).toBeNull();
  });

  it('disables a user and rejects login', () => {
    const created = createOperator(
      {
        email: 'ops@example.com',
        password: 'long-enough',
        role: 'system_admin',
      },
      env()
    );
    updateOperator(created.id, { disabled: true }, env());
    expect(
      verifyOperatorCredentials(
        'ops@example.com',
        'long-enough',
        { loginType: 'admin' },
        env()
      )
    ).toBeNull();
    expect(listOperators(env())).toHaveLength(1);
  });

  it('imports TENANT_AUTH_USERS once', () => {
    const importEnv = {
      INOYU_DATA_DIR: dataDir,
      TENANT_AUTH_USERS: JSON.stringify({ 'acme|user@example.com': 'imported-pass' }),
    };
    expect(hasEnabledTenantOperators(importEnv)).toBe(true);
    expect(
      verifyOperatorCredentials(
        'user@example.com',
        'imported-pass',
        { loginType: 'tenant', tenantId: 'acme' },
        importEnv
      )
    ).not.toBeNull();
  });
});
