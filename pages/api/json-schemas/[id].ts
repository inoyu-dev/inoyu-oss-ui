import type { NextApiResponse } from 'next';
import axios from 'axios';
import { createHandler, type AuthenticatedRequest } from '@/lib/api-middleware';
import { getUnomiConfig, getAuthCredentials, isUnomiV3, hasV3Credentials } from '@/lib/unomi-config';

export default createHandler({
  methods: ['GET', 'DELETE'],
  auth: true,
  handler: async (req: AuthenticatedRequest, res: NextApiResponse) => {
    const { id } = req.query;
    const config = getUnomiConfig(req);

    let auth: { username: string; password: string } | undefined;

    if (isUnomiV3() && hasV3Credentials(req)) {
      const authCreds = await getAuthCredentials('/cxs/jsonSchema', {
        cookies: req.cookies as { [key: string]: string },
      });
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
        const queryEndpoint = '/cxs/jsonSchema/query';
        const schemaId = decodeURIComponent(Array.isArray(id) ? id[0] : String(id || ''));
        const response = await axios.post<string | Record<string, unknown>>(
          `${config.baseUrl}${queryEndpoint}`,
          schemaId,
          {
            headers: {
              'Content-Type': 'text/plain',
            },
            ...(auth && { auth }),
          }
        );
        const payload = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
        return res.status(200).json(payload);
      }

      if (req.method === 'DELETE') {
        const deleteEndpoint = '/cxs/jsonSchema/delete';
        const schemaId = decodeURIComponent(Array.isArray(id) ? id[0] : String(id || ''));
        const response = await axios.post<boolean>(
          `${config.baseUrl}${deleteEndpoint}`,
          schemaId,
          {
            headers: {
              'Content-Type': 'text/plain',
            },
            ...(auth && { auth }),
          }
        );
        return res.status(200).json({ success: response.data });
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
