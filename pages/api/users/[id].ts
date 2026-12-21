import { createHandler } from '@/lib/api-middleware';
import {
  findOperatorById,
  updateOperator,
  type OperatorRole,
} from '@/lib/operator-directory';
import { requireAdmin } from '@/utils/admin-auth';

const ROLES: OperatorRole[] = ['system_admin', 'tenant_admin', 'tenant_user'];

function isRole(value: unknown): value is OperatorRole {
  return typeof value === 'string' && ROLES.includes(value as OperatorRole);
}

export default createHandler({
  methods: ['PATCH'],
  auth: true,
  handler: async (req, res) => {
    requireAdmin(req);
    const id = typeof req.query.id === 'string' ? req.query.id : '';
    if (!id || !findOperatorById(id)) {
      return res.status(404).json({ error: 'User not found' });
    }

    const body = req.body as {
      disabled?: boolean;
      password?: string;
      role?: string;
      tenantId?: string | null;
    };

    if (body.role !== undefined && !isRole(body.role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    try {
      const user = updateOperator(id, {
        disabled: body.disabled,
        password: body.password,
        role: body.role,
        tenantId: body.tenantId,
      });
      return res.status(200).json({ user });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update user';
      return res.status(400).json({ error: message });
    }
  },
});
