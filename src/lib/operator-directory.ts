import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

import { getDataDir, hashPassword, verifyPassword } from '@/lib/bootstrap-admin';

export type OperatorRole = 'system_admin' | 'tenant_admin' | 'tenant_user';

export type OperatorRecord = {
  id: string;
  email: string;
  role: OperatorRole;
  tenantId: string | null;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
};

type OperatorRow = {
  id: string;
  email: string;
  password_hash: string;
  role: OperatorRole;
  tenant_id: string | null;
  disabled: number;
  created_at: string;
  updated_at: string;
};

const MIN_PASSWORD_LENGTH = 8;

let cachedDb: DatabaseSync | null = null;
let cachedPath = '';

function dbPath(env: Record<string, string | undefined> = process.env): string {
  return path.join(getDataDir(env), 'operators.sqlite');
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toRecord(row: OperatorRow): OperatorRecord {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    tenantId: row.tenant_id,
    disabled: row.disabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function closeOperatorDirectory(): void {
  if (cachedDb) {
    cachedDb.close();
    cachedDb = null;
    cachedPath = '';
  }
}

function openDb(env: Record<string, string | undefined> = process.env): DatabaseSync {
  const file = dbPath(env);
  if (cachedDb && cachedPath === file) {
    return cachedDb;
  }
  closeOperatorDirectory();
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS operators (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      tenant_id TEXT,
      disabled INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS operators_email_tenant
      ON operators (email, IFNULL(tenant_id, ''));
  `);
  cachedDb = db;
  cachedPath = file;
  importEnvUsers(db, env);
  return db;
}

function importEnvUsers(
  db: DatabaseSync,
  env: Record<string, string | undefined>
): void {
  const count = db.prepare('SELECT COUNT(*) AS n FROM operators').get() as { n: number };
  if (count.n > 0) {
    return;
  }

  const stamp = nowIso();
  const insert = db.prepare(`
    INSERT INTO operators (id, email, password_hash, role, tenant_id, disabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?)
  `);

  const adminUsers = env.ADMIN_USERS?.trim();
  if (adminUsers) {
    try {
      const parsed = JSON.parse(adminUsers) as Record<string, string>;
      for (const [email, password] of Object.entries(parsed)) {
        if (!email || !password) continue;
        insert.run(
          randomUUID(),
          normalizeEmail(email),
          hashPassword(password),
          'system_admin',
          null,
          stamp,
          stamp
        );
      }
    } catch {
      // Ignore a malformed import map; login still fails closed on env verify.
    }
  }

  const tenantUsers = env.TENANT_AUTH_USERS?.trim();
  if (tenantUsers) {
    try {
      const parsed = JSON.parse(tenantUsers) as Record<string, string>;
      for (const [key, password] of Object.entries(parsed)) {
        const sep = key.indexOf('|');
        if (sep <= 0 || !password) continue;
        const tenantId = key.slice(0, sep).trim();
        const email = normalizeEmail(key.slice(sep + 1));
        if (!tenantId || !email) continue;
        insert.run(
          randomUUID(),
          email,
          hashPassword(password),
          'tenant_user',
          tenantId,
          stamp,
          stamp
        );
      }
    } catch {
      // Ignore a malformed import map.
    }
  }
}

function validatePassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
}

function validateRole(role: OperatorRole, tenantId: string | null): void {
  switch (role) {
    case 'system_admin':
      if (tenantId) {
        throw new Error('System admin cannot be assigned to a tenant');
      }
      return;
    case 'tenant_admin':
    case 'tenant_user':
      if (!tenantId) {
        throw new Error('Tenant users must be assigned to a tenant');
      }
      return;
    default: {
      const exhaustive: never = role;
      throw new Error(`Unknown role: ${exhaustive}`);
    }
  }
}

export function listOperators(
  env: Record<string, string | undefined> = process.env
): OperatorRecord[] {
  const rows = openDb(env)
    .prepare('SELECT * FROM operators ORDER BY email ASC')
    .all() as OperatorRow[];
  return rows.map(toRecord);
}

export function hasEnabledTenantOperators(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!existsSync(dbPath(env)) && !env.ADMIN_USERS && !env.TENANT_AUTH_USERS) {
    return false;
  }
  const row = openDb(env)
    .prepare(
      `SELECT COUNT(*) AS n FROM operators
       WHERE disabled = 0 AND role IN ('tenant_admin', 'tenant_user')`
    )
    .get() as { n: number };
  return row.n > 0;
}

export function isTenantLoginAvailable(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (env.TENANT_AUTH_PASSWORD?.trim()) {
    return true;
  }
  try {
    return hasEnabledTenantOperators(env);
  } catch {
    return Boolean(env.TENANT_AUTH_USERS?.trim());
  }
}

export function findOperatorById(
  id: string,
  env: Record<string, string | undefined> = process.env
): OperatorRecord | null {
  const row = openDb(env)
    .prepare('SELECT * FROM operators WHERE id = ?')
    .get(id) as OperatorRow | undefined;
  return row ? toRecord(row) : null;
}

export function createOperator(
  input: {
    email: string;
    password: string;
    role: OperatorRole;
    tenantId?: string | null;
  },
  env: Record<string, string | undefined> = process.env
): OperatorRecord {
  const email = normalizeEmail(input.email);
  if (!email || !email.includes('@')) {
    throw new Error('A valid email is required');
  }
  validatePassword(input.password);
  const tenantId = input.tenantId?.trim() || null;
  validateRole(input.role, tenantId);

  const stamp = nowIso();
  const id = randomUUID();
  try {
    openDb(env)
      .prepare(
        `INSERT INTO operators (id, email, password_hash, role, tenant_id, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(id, email, hashPassword(input.password), input.role, tenantId, stamp, stamp);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('UNIQUE')) {
      throw new Error('A user with that email already exists for this tenant');
    }
    throw error;
  }
  return findOperatorById(id, env) as OperatorRecord;
}

export function updateOperator(
  id: string,
  patch: {
    disabled?: boolean;
    password?: string;
    role?: OperatorRole;
    tenantId?: string | null;
  },
  env: Record<string, string | undefined> = process.env
): OperatorRecord {
  const current = openDb(env)
    .prepare('SELECT * FROM operators WHERE id = ?')
    .get(id) as OperatorRow | undefined;
  if (!current) {
    throw new Error('User not found');
  }

  const role = patch.role ?? current.role;
  const tenantId =
    patch.tenantId === undefined ? current.tenant_id : patch.tenantId?.trim() || null;
  validateRole(role, tenantId);

  let passwordHash = current.password_hash;
  if (patch.password !== undefined) {
    validatePassword(patch.password);
    passwordHash = hashPassword(patch.password);
  }

  const disabled = patch.disabled === undefined ? current.disabled : patch.disabled ? 1 : 0;
  openDb(env)
    .prepare(
      `UPDATE operators
       SET password_hash = ?, role = ?, tenant_id = ?, disabled = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(passwordHash, role, tenantId, disabled, nowIso(), id);

  return findOperatorById(id, env) as OperatorRecord;
}

export function verifyOperatorCredentials(
  email: string,
  password: string,
  opts: { loginType: 'admin' | 'tenant'; tenantId?: string },
  env: Record<string, string | undefined> = process.env
): OperatorRecord | null {
  const normalized = normalizeEmail(email);
  const db = openDb(env);
  let row: OperatorRow | undefined;
  if (opts.loginType === 'admin') {
    row = db
      .prepare(
        `SELECT * FROM operators
         WHERE email = ? AND role = 'system_admin' AND disabled = 0`
      )
      .get(normalized) as OperatorRow | undefined;
  } else {
    const tenantId = opts.tenantId?.trim();
    if (!tenantId) {
      return null;
    }
    row = db
      .prepare(
        `SELECT * FROM operators
         WHERE email = ? AND tenant_id = ? AND disabled = 0
           AND role IN ('tenant_admin', 'tenant_user')`
      )
      .get(normalized, tenantId) as OperatorRow | undefined;
  }
  if (!row || !verifyPassword(password, row.password_hash)) {
    return null;
  }
  return toRecord(row);
}

export function directoryHasUsers(
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!existsSync(dbPath(env))) {
    return Boolean(env.ADMIN_USERS?.trim() || env.TENANT_AUTH_USERS?.trim());
  }
  const row = openDb(env).prepare('SELECT COUNT(*) AS n FROM operators').get() as {
    n: number;
  };
  return row.n > 0;
}
