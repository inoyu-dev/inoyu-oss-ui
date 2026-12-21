/**
 * Server-side Groovy action listing against Unomi with system credentials.
 * Tenant keys cannot call the administrator Groovy REST API, and tenant-scoped
 * definition lists omit scripts saved in the system tenant.
 */

import { getUnomiConfig } from '@/lib/unomi-config';
import { mapGroovyActionList, mapGroovyFallbackActions, type GroovyActionSummary } from '@/lib/groovy-actions';

function systemAuthHeader(): string {
  const config = getUnomiConfig();
  return `Basic ${Buffer.from(`${config.systemUser}:${config.systemPassword}`, 'utf8').toString('base64')}`;
}

async function unomiGet(path: string): Promise<Response> {
  const config = getUnomiConfig();
  return fetch(`${config.baseUrl}${path}`, {
    headers: {
      Authorization: systemAuthHeader(),
      Accept: 'application/json',
      'Accept-Language': 'en',
      'X-Unomi-Tenant-Id': 'system',
    },
    signal: AbortSignal.timeout(8000),
  });
}

export async function listGroovyActionsFromUnomi(): Promise<GroovyActionSummary[]> {
  const listRes = await unomiGet('/cxs/groovyActions');
  if (listRes.ok) {
    return mapGroovyActionList(await listRes.json());
  }

  if (listRes.status !== 404 && listRes.status !== 405) {
    throw new Error(`Failed to list groovy actions (${listRes.status})`);
  }

  const fallback = await unomiGet('/cxs/definitions/actions');
  if (!fallback.ok) {
    return [];
  }
  return mapGroovyFallbackActions((await fallback.json()) as Array<Record<string, unknown>>);
}
