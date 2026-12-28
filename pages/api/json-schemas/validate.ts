import type { NextApiResponse } from 'next';
import axios from 'axios';
import { createHandler, type AuthenticatedRequest } from '@/lib/api-middleware';
import { getUnomiConfig, getAuthCredentials, isUnomiV3, hasV3Credentials } from '@/lib/unomi-config';

export default createHandler({
  methods: ['POST'],
  auth: true,
  handler: async (req: AuthenticatedRequest, res: NextApiResponse) => {
    const config = getUnomiConfig(req);
    const endpoint = '/cxs/jsonSchema/validateEvent';

    let auth: { username: string; password: string } | undefined;

    if (isUnomiV3() && hasV3Credentials(req)) {
      const authCreds = await getAuthCredentials(endpoint, req);
      if (authCreds) {
        auth = authCreds;
      }
    } else {
      auth = {
        username: config.systemUser,
        password: config.systemPassword,
      };
    }

    const eventJson = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

    try {
      const response = await axios.post<
        Array<{
          message: string;
          path: string;
          schemaPath: string;
        }>
      >(`${config.baseUrl}${endpoint}`, eventJson, {
        headers: {
          'Content-Type': 'application/json',
        },
        ...(auth && { auth }),
      });
      return res.status(200).json(response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status || 500;
        const message = error.response?.data?.error || error.message || 'Internal server error';
        return res.status(status).json({ error: message });
      }
      throw error;
    }
  },
});
