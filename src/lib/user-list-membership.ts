export function readProfileLists(systemProperties: unknown): string[] {
  if (!systemProperties || typeof systemProperties !== 'object') {
    return [];
  }
  const lists = (systemProperties as { lists?: unknown }).lists;
  if (!Array.isArray(lists)) {
    return [];
  }
  return lists.filter((item): item is string => typeof item === 'string' && item.length > 0);
}

export function withListMembership(lists: string[], listId: string, member: boolean): string[] {
  const next = new Set(lists);
  if (member) {
    next.add(listId);
  } else {
    next.delete(listId);
  }
  return Array.from(next);
}
