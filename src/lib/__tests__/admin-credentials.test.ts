import { verifyAdminCredentials } from '../admin-credentials';

describe('verifyAdminCredentials', () => {
  const isolated = { INOYU_DATA_DIR: '/tmp/inoyu-admin-credentials-missing' };

  it('uses ADMIN_USERS when the map is set and does not fall through', () => {
    const env = {
      ...isolated,
      ADMIN_USERS: JSON.stringify({ 'ops@example.com': 'secret' }),
      ADMIN_EMAIL: 'admin@inoyu.local',
      ADMIN_PASSWORD: 'admin',
    };
    expect(verifyAdminCredentials('ops@example.com', 'secret', env)).toBe(true);
    expect(verifyAdminCredentials('admin@inoyu.local', 'admin', env)).toBe(false);
  });

  it('fails closed on invalid ADMIN_USERS JSON', () => {
    expect(
      verifyAdminCredentials('admin@inoyu.local', 'admin', {
        ...isolated,
        ADMIN_USERS: '{not-json',
        ADMIN_EMAIL: 'admin@inoyu.local',
        ADMIN_PASSWORD: 'admin',
      })
    ).toBe(false);
  });

  it('uses ADMIN_EMAIL when ADMIN_USERS is unset', () => {
    expect(
      verifyAdminCredentials('admin@inoyu.local', 'admin', {
        ...isolated,
        ADMIN_EMAIL: 'admin@inoyu.local',
        ADMIN_PASSWORD: 'admin',
      })
    ).toBe(true);
  });
});
