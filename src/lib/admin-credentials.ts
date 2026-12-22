import { DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD } from '@/config/env-defaults';
import {
  isSecureAuthRequired,
  usingDefaultAdminCredentials,
} from '@/lib/auth-security';
import { verifyBootstrapAdmin } from '@/lib/bootstrap-admin';
import { verifyOperatorCredentials } from '@/lib/operator-directory';

export function verifyAdminCredentials(
  email: string,
  password: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const directoryMatch = verifyOperatorCredentials(
    email,
    password,
    { loginType: 'admin' },
    env
  );
  if (directoryMatch) {
    return true;
  }

  const bootstrapMatch = verifyBootstrapAdmin(email, password, env);
  if (bootstrapMatch !== null) {
    return bootstrapMatch;
  }

  const usersRaw = env.ADMIN_USERS?.trim();
  if (usersRaw) {
    try {
      const users = JSON.parse(usersRaw) as Record<string, string>;
      const expected = users[email] ?? users[email.toLowerCase()];
      return typeof expected === 'string' && expected.length > 0 && expected === password;
    } catch {
      return false;
    }
  }

  if (isSecureAuthRequired(env) && usingDefaultAdminCredentials(env)) {
    return false;
  }

  const adminEmail = env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const adminPassword = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  return email === adminEmail && password === adminPassword;
}
