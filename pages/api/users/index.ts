import { createHandler } from '@/lib/api-middleware';
import {
  createOperator,
  listOperators,
  type OperatorRole,
} from '@/lib/operator-directory';
import { requireAdmin } from '@/utils/admin-auth';

const ROLES: OperatorRole[] = ['system_admin', 'tenant_admin', 'tenant_user'];

function isRole(value: unknown): value is OperatorRole {
  return typeof value === 'string' && ROLES.includes(value as OperatorRole);
}

export default createHandler({
  methods: ['GET', 'POST'],
  auth: true,
  handler: async (req, res) => {
    requireAdmin(req);

    if (req.method === 'GET') {
      return res.status(200).json({ users: listOperators() });
    }

    const body = req.body as {
      email?: string;
      password?: string;
      role?: string;
      tenantId?: string;
    };

    if (!isRole(body.role)) {
      return res.status(400).json({ error: 'Role must be system_admin, tenant_admin, or tenant_user' });
    }

    try {
      const user = createOperator({
        email: body.email || '',
        password: body.password || '',
        role: body.role,
        tenantId: body.tenantId,
      });
      return res.status(201).json({ user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create user';
      return res.status(400).json({ error: message });
    }
  },
});
