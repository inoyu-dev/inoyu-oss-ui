import { assertAuthConfig } from './src/lib/auth-security';

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    assertAuthConfig();
  }
}
