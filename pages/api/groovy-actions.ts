import { createHandler, APIError } from '@/lib/api-middleware';
import { requireAdmin } from '@/utils/admin-auth';
import { listGroovyActionsFromUnomi } from '@/lib/groovy-unomi';
import { getDefaultFeatureFlags, type DeploymentType } from '@/config/feature-flags';
import { DEFAULT_DEPLOYMENT_TYPE } from '@/config/env-defaults';

export default createHandler({
  methods: ['GET'],
  handler: async (req, res) => {
    requireAdmin(req);
    const deploymentType = (process.env.DEPLOYMENT_TYPE || DEFAULT_DEPLOYMENT_TYPE) as DeploymentType;
    if (!getDefaultFeatureFlags(deploymentType).groovyActions) {
      throw new APIError(403, 'Groovy Actions are not available in this deployment type');
    }

    const actions = await listGroovyActionsFromUnomi();
    return res.status(200).json(actions);
  },
});
