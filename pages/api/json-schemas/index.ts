import type { NextApiResponse } from 'next';
import axios from 'axios';
import { createHandler, type AuthenticatedRequest } from '@/lib/api-middleware';
import { getUnomiConfig, getAuthCredentials, isUnomiV3, hasV3Credentials } from '@/lib/unomi-config';

export default createHandler({
  methods: ['GET', 'POST'],
  auth: true,
  handler: async (req: AuthenticatedRequest, res: NextApiResponse) => {
    const config = getUnomiConfig(req);
    const endpoint = '/cxs/jsonSchema';

    let auth: { username: string; password: string } | undefined;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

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

    try {
      if (req.method === 'GET') {
        const response = await axios.get<string[]>(`${config.baseUrl}${endpoint}`, {
          headers,
          ...(auth && { auth }),
        });
        return res.status(200).json(response.data);
      }

      if (req.method === 'POST') {
        const response = await axios.post(`${config.baseUrl}${endpoint}`, req.body, {
          headers,
          ...(auth && { auth }),
        });
        return res.status(200).json(response.data);
      }

      return res.status(405).json({ error: 'Method not allowed' });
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
