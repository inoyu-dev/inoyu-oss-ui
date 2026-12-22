import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

import { verifyAdminCredentials } from '../admin-credentials';
import {
  changeBootstrapAdminPassword,
  hashPassword,
  needsFirstRunSetup,
  verifyPassword,
} from '../bootstrap-admin';

describe('bootstrap-admin', () => {
  let dataDir: string;
  const envBase = {
    INOYU_REQUIRE_SETUP: 'true',
    ADMIN_EMAIL: 'admin@inoyu.local',
    ADMIN_PASSWORD: 'admin',
  };

  beforeEach(() => {
    dataDir = mkdtempSync(path.join(tmpdir(), 'inoyu-bootstrap-'));
  });

  afterEach(() => {
    rmSync(dataDir, { recursive: true, force: true });
  });

  it('hashes and verifies a password', () => {
    const stored = hashPassword('correct-horse');
    expect(verifyPassword('correct-horse', stored)).toBe(true);
    expect(verifyPassword('wrong', stored)).toBe(false);
  });

  it('requires setup until the bootstrap record is completed', () => {
    const env = { ...envBase, INOYU_DATA_DIR: dataDir };
    expect(needsFirstRunSetup(env)).toBe(true);
    changeBootstrapAdminPassword('admin@inoyu.local', 'new-password', env);
    expect(verifyAdminCredentials('admin@inoyu.local', 'new-password', env)).toBe(true);
    expect(verifyAdminCredentials('admin@inoyu.local', 'admin', env)).toBe(false);
    expect(needsFirstRunSetup(env)).toBe(true);
  });
});
