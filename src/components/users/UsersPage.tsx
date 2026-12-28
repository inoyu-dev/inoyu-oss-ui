import React, { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'next-i18next/pages';
import Layout from '@/components/layout/Layout';
import ProtectedRoute from '@/components/ProtectedRoute';
import ProtectedAdminRoute from '@/components/ProtectedAdminRoute';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

type OperatorRole = 'system_admin' | 'tenant_admin' | 'tenant_user';

type OperatorUser = {
  id: string;
  email: string;
  role: OperatorRole;
  tenantId: string | null;
  disabled: boolean;
};

const ROLE_LABEL: Record<OperatorRole, string> = {
  system_admin: 'System admin',
  tenant_admin: 'Tenant admin',
  tenant_user: 'Tenant user',
};

export default function UsersPage() {
  const { t } = useTranslation('common');
  const [users, setUsers] = useState<OperatorUser[]>([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<OperatorRole>('tenant_user');
  const [tenantId, setTenantId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showDisabled, setShowDisabled] = useState(false);

  const loadUsers = async () => {
    const response = await fetch('/api/users');
    if (!response.ok) {
      setError(t('Could not load users'));
      return;
    }
    const body = (await response.json()) as { users: OperatorUser[] };
    setUsers(body.users);
  };

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          role,
          tenantId: role === 'system_admin' ? undefined : tenantId,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(body.error || t('Could not create user'));
        return;
      }
      setEmail('');
      setPassword('');
      setTenantId('');
      await loadUsers();
    } finally {
      setSaving(false);
    }
  };

  const patchUser = async (id: string, patch: Record<string, unknown>) => {
    setError('');
    const response = await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error || t('Could not update user'));
      return;
    }
    await loadUsers();
  };

  return (
    <ProtectedRoute>
      <ProtectedAdminRoute>
        <Layout>
          <div className="space-y-4" data-testid="users-page">
            <div>
              <h1 className="text-2xl font-bold">{t('Users')}</h1>
              <p className="text-muted-foreground mt-1">
                {t('Add teammates, reset passwords, and disable access.')}
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-600" data-testid="users-error">
                {error}
              </p>
            )}

            <Card>
              <CardHeader>
                <CardTitle>{t('Add user')}</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreate}>
                  <div className="space-y-2">
                    <Label htmlFor="user-email">{t('Email address')}</Label>
                    <Input
                      id="user-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="user-password">{t('Password')}</Label>
                    <Input
                      id="user-password"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      minLength={8}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="user-role">{t('Role')}</Label>
                    <select
                      id="user-role"
                      className="w-full rounded-md border px-3 py-2"
                      value={role}
                      onChange={(event) => setRole(event.target.value as OperatorRole)}
                    >
                      <option value="system_admin">{t('System admin')}</option>
                      <option value="tenant_admin">{t('Tenant admin')}</option>
                      <option value="tenant_user">{t('Tenant user')}</option>
                    </select>
                  </div>
                  {role !== 'system_admin' && (
                    <div className="space-y-2">
                      <Label htmlFor="user-tenant">{t('Tenant ID')}</Label>
                      <Input
                        id="user-tenant"
                        value={tenantId}
                        onChange={(event) => setTenantId(event.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div className="md:col-span-2">
                    <Button type="submit" disabled={saving} data-testid="users-create">
                      {saving ? t('Saving...') : t('Create user')}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3">
                  <CardTitle>{t('Directory')}</CardTitle>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDisabled((current) => !current)}
                  >
                    {showDisabled ? t('Hide disabled') : t('Show disabled')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {users.filter((user) => showDisabled || !user.disabled).length === 0 ? (
                  <p className="text-muted-foreground">{t('No users yet')}</p>
                ) : (
                  <ul className="space-y-3">
                    {users.filter((user) => showDisabled || !user.disabled).map((user) => (
                      <li
                        key={user.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
                        data-testid={`user-row-${user.email}`}
                      >
                        <div>
                          <div className="font-medium">{user.email}</div>
                          <div className="text-sm text-muted-foreground">
                            {t(ROLE_LABEL[user.role])}
                            {user.tenantId ? ` · ${user.tenantId}` : ''}
                            {user.disabled ? ` · ${t('Disabled')}` : ''}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              const next = window.prompt(t('New password'));
                              if (next) {
                                void patchUser(user.id, { password: next });
                              }
                            }}
                          >
                            {t('Reset password')}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              void patchUser(user.id, { disabled: !user.disabled })
                            }
                          >
                            {user.disabled ? t('Enable') : t('Disable')}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </Layout>
      </ProtectedAdminRoute>
    </ProtectedRoute>
  );
}
