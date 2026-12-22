import axios from 'axios';
import { readProfileLists, withListMembership } from '@/lib/user-list-membership';
import type { UnomiMetadata, UnomiProfile, UnomiUserList } from './unomi-types';

export async function getAllUserLists(): Promise<UnomiMetadata[]> {
  try {
    const response = await axios.get('/api/cxs/lists');
    const data = response.data;
    // Handle both array and object with list property
    if (Array.isArray(data)) {
      return data;
    }
    return data?.list || [];
  } catch (error) {
    console.error('Error fetching user lists:', error);
    throw error;
  }
}

export async function getUserListDefinition(listId: string): Promise<UnomiUserList> {
  try {
    const response = await axios.get(`/api/cxs/lists/${listId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching user list definition:', error);
    throw error;
  }
}

export async function deleteUserList(listId: string): Promise<void> {
  try {
    await axios.delete(`/api/cxs/lists/${encodeURIComponent(listId)}`);
  } catch (error) {
    console.error('Error deleting user list:', error);
    throw error;
  }
}

export async function getUserListMembers(listId: string, limit = 50): Promise<Array<{
  itemId: string;
  properties?: { firstName?: string; lastName?: string; email?: string };
}>> {
  try {
    const response = await axios.post('/api/cxs/profiles/search', {
      offset: 0,
      limit,
      condition: {
        type: 'profileUserListCondition',
        parameterValues: {
          lists: [listId],
          matchType: 'in',
        },
      },
    });
    return response.data?.list ?? [];
  } catch (error) {
    console.error('Error fetching user list members:', error);
    throw error;
  }
}

export async function searchProfilesForList(term: string, limit = 10): Promise<Array<{
  itemId: string;
  properties?: { firstName?: string; lastName?: string; email?: string };
}>> {
  const trimmed = term.trim();
  if (!trimmed) {
    return [];
  }
  const response = await axios.post('/api/cxs/profiles/search', {
    offset: 0,
    limit,
    condition: {
      type: 'booleanCondition',
      parameterValues: {
        operator: 'or',
        subConditions: [
          {
            type: 'profilePropertyCondition',
            parameterValues: {
              propertyName: 'properties.email',
              comparisonOperator: 'contains',
              propertyValue: trimmed,
            },
          },
          {
            type: 'profilePropertyCondition',
            parameterValues: {
              propertyName: 'itemId',
              comparisonOperator: 'equals',
              propertyValue: trimmed,
            },
          },
        ],
      },
    },
  });
  return response.data?.list ?? [];
}

async function setProfileListMembership(profileId: string, listId: string, member: boolean): Promise<void> {
  const response = await axios.get<UnomiProfile & { systemProperties?: Record<string, unknown> }>(
    `/api/cxs/profiles/${encodeURIComponent(profileId)}`
  );
  const profile = response.data;
  const lists = withListMembership(readProfileLists(profile.systemProperties), listId, member);
  await axios.post('/api/cxs/profiles', {
    itemId: profile.itemId,
    itemType: 'profile',
    properties: profile.properties ?? {},
    systemProperties: {
      ...(profile.systemProperties ?? {}),
      lists,
    },
  });
}

export async function addUserListMember(listId: string, profileId: string): Promise<void> {
  await setProfileListMembership(profileId, listId, true);
}

export async function removeUserListMember(listId: string, profileId: string): Promise<void> {
  await setProfileListMembership(profileId, listId, false);
}
