import React, { FormEvent, useEffect, useState } from 'react';
import { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next/pages';
import { AuthBrandHeader } from '../src/components/auth/AuthBrandHeader';

type SetupStatus = {
  needsSetup: boolean;
  unomiConnected: boolean;
  tenantsExist: boolean;
  supportsTenants: boolean;
  showTenantAdminUi: boolean;
  adminEmail: string;
  passwordChanged: boolean;
};

const Setup: NextPage = () => {
  const { t } = useTranslation('common');
  const router = useRouter();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tenantId, setTenantId] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStatus = () => {
    fetch('/api/auth/setup')
      .then((res) => res.json())
      .then((data: SetupStatus) => {
        setStatus(data);
        setEmail(data.adminEmail || '');
      })
      .catch(() => {
        setError(t('Could not load setup status'));
      });
  };

  useEffect(() => {
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError(t('Passwords do not match'));
      return;
    }
    setSaving(true);
    try {
      const response = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          currentPassword,
          newPassword,
          tenantId: tenantId.trim() || undefined,
          tenantName: tenantName.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || t('Setup failed'));
      }
      router.push('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Setup failed'));
    } finally {
      setSaving(false);
    }
  };

  const needsTenant = Boolean(status?.supportsTenants && !status?.tenantsExist);
  const setupComplete = Boolean(status && !status.needsSetup);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 dark:from-gray-900 dark:to-gray-950 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-gray-800 dark:bg-gray-900">
        <AuthBrandHeader
          title={setupComplete ? t('Setup is complete') : t('Set up this Inoyu UI')}
          subtitle={
            setupComplete
              ? t('This workspace is ready. Sign in to manage tenants, users, and customer data.')
              : t('Change the bootstrap password, confirm Unomi, and create the first tenant. After login, open Users to invite a teammate.')
          }
        />
        {!status && !error && (
          <p className="text-center text-sm text-gray-600 dark:text-gray-400">{t('Loading setup…')}</p>
        )}
        {setupComplete && (
          <div className="space-y-4" data-testid="setup-complete">
            <div
              className={`text-sm rounded-md p-3 border ${
                status?.unomiConnected
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200'
                  : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              }`}
              data-testid="setup-unomi-status"
            >
              {status?.unomiConnected
                ? t('Unomi is reachable')
                : t('Unomi is not reachable yet. Start the stack, then retry.')}
            </div>
            <button
              type="button"
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
              onClick={() => router.push('/login')}
            >
              {t('Continue to sign in')}
            </button>
          </div>
        )}

        {!setupComplete && status && (
          <div
            className={`text-sm rounded-md p-3 border ${
              status.unomiConnected
                ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-800 dark:text-green-200'
                : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
            }`}
            data-testid="setup-unomi-status"
          >
            {status.unomiConnected
              ? t('Unomi is reachable')
              : t('Unomi is not reachable yet. Start the stack, then retry.')}
          </div>
        )}

        {status && !setupComplete && (
        <form className="mt-2 space-y-4" onSubmit={handleSubmit} data-testid="setup-form">
          <div>
            <label htmlFor="setup-email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('Email address')}
            </label>
            <input
              id="setup-email"
              type="email"
              required
              className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="setup-email"
            />
          </div>
          <div>
            <label htmlFor="setup-current-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('Current bootstrap password')}
            </label>
            <input
              id="setup-current-password"
              type="password"
              required
              className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              data-testid="setup-current-password"
            />
          </div>
          <div>
            <label htmlFor="setup-new-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('New password')}
            </label>
            <input
              id="setup-new-password"
              type="password"
              required
              minLength={8}
              className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              data-testid="setup-new-password"
            />
          </div>
          <div>
            <label htmlFor="setup-confirm-password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t('Confirm new password')}
            </label>
            <input
              id="setup-confirm-password"
              type="password"
              required
              minLength={8}
              className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              data-testid="setup-confirm-password"
            />
          </div>

          {needsTenant && (
            <>
              <div>
                <label htmlFor="setup-tenant-id" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('First tenant ID')}
                </label>
                <input
                  id="setup-tenant-id"
                  type="text"
                  required
                  className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  data-testid="setup-tenant-id"
                />
              </div>
              <div>
                <label htmlFor="setup-tenant-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('First tenant name')}
                </label>
                <input
                  id="setup-tenant-name"
                  type="text"
                  className="appearance-none relative block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white dark:bg-gray-800 rounded-md sm:text-sm"
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  data-testid="setup-tenant-name"
                />
              </div>
            </>
          )}

          {error && (
            <div className="text-red-500 text-sm bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3" data-testid="setup-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || status?.unomiConnected === false}
            className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            data-testid="setup-submit"
          >
            {saving ? t('Saving...') : t('Finish setup')}
          </button>
        </form>
        )}
      </div>
    </div>
  );
};

export default Setup;
