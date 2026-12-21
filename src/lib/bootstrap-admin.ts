import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';

import { DEFAULT_ADMIN_EMAIL } from '@/config/env-defaults';
import { isSetupRequired } from '@/lib/auth-security';

export type BootstrapAdminRecord = {
  email: string;
  passwordHash: string;
  setupCompleted: boolean;
};

const SCRYPT_KEYLEN = 64;

export function getDataDir(
  env: Record<string, string | undefined> = process.env
): string {
  return env.INOYU_DATA_DIR?.trim() || path.join(process.cwd(), '.data');
}

function recordPath(env: Record<string, string | undefined> = process.env): string {
  return path.join(getDataDir(env), 'bootstrap-admin.json');
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) {
    return false;
  }
  const actual = scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function readBootstrapAdmin(
  env: Record<string, string | undefined> = process.env
): BootstrapAdminRecord | null {
  const file = recordPath(env);
  if (!existsSync(file)) {
    return null;
  }
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as BootstrapAdminRecord;
    if (!parsed?.email || !parsed?.passwordHash) {
      return null;
    }
    return {
      email: parsed.email,
      passwordHash: parsed.passwordHash,
      setupCompleted: parsed.setupCompleted === true,
    };
  } catch {
    return null;
  }
}

export function writeBootstrapAdmin(
  record: BootstrapAdminRecord,
  env: Record<string, string | undefined> = process.env
): void {
  const dir = getDataDir(env);
  mkdirSync(dir, { recursive: true });
  writeFileSync(recordPath(env), `${JSON.stringify(record, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
}

export function getBootstrapAdminEmail(
  env: Record<string, string | undefined> = process.env
): string {
  return readBootstrapAdmin(env)?.email || env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
}

export function verifyBootstrapAdmin(
  email: string,
  password: string,
  env: Record<string, string | undefined> = process.env
): boolean | null {
  const record = readBootstrapAdmin(env);
  if (!record) {
    return null;
  }
  if (email !== record.email && email.toLowerCase() !== record.email.toLowerCase()) {
    return false;
  }
  return verifyPassword(password, record.passwordHash);
}

export function changeBootstrapAdminPassword(
  email: string,
  newPassword: string,
  env: Record<string, string | undefined> = process.env
): void {
  writeBootstrapAdmin(
    {
      email,
      passwordHash: hashPassword(newPassword),
      setupCompleted: readBootstrapAdmin(env)?.setupCompleted === true,
    },
    env
  );
}

export function markSetupCompleted(
  env: Record<string, string | undefined> = process.env
): void {
  const record = readBootstrapAdmin(env);
  if (!record) {
    return;
  }
  writeBootstrapAdmin({ ...record, setupCompleted: true }, env);
}

export function needsFirstRunSetup(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!isSetupRequired(env)) {
    return false;
  }
  const record = readBootstrapAdmin(env);
  return record?.setupCompleted !== true;
}
