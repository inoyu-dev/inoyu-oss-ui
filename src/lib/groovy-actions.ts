export interface GroovyActionSummary {
  id: string;
  name: string;
  version?: string;
  scope?: string;
  deployed?: boolean;
  script?: string;
}

export function mapGroovyActionList(body: unknown): GroovyActionSummary[] {
  const rawList = Array.isArray(body)
    ? body
    : body && typeof body === 'object' && Array.isArray((body as { list?: unknown }).list)
      ? (body as { list: unknown[] }).list
      : body && typeof body === 'object' && Array.isArray((body as { actionTypes?: unknown }).actionTypes)
        ? (body as { actionTypes: unknown[] }).actionTypes
        : [];

  return rawList.map((item, index) => {
    const record = (item ?? {}) as Record<string, unknown>;
    const meta = (record.metadata as Record<string, unknown> | undefined) || {};
    const id = String(meta.id || record.id || record.name || `groovy-${index}`);
    return {
      id,
      name: String(meta.name || record.name || id),
      version: meta.version != null ? String(meta.version) : undefined,
      scope: meta.scope != null ? String(meta.scope) : undefined,
      deployed: true,
      script: typeof record.script === 'string' ? record.script : undefined,
    };
  });
}

export function mapGroovyFallbackActions(types: Array<Record<string, unknown>>): GroovyActionSummary[] {
  return types
    .filter((item) => {
      const tags = [
        ...((item.tags as string[] | undefined) ?? []),
        ...(((item.metadata as { tags?: string[] } | undefined)?.tags) ?? []),
        String(item.actionExecutor || ''),
      ]
        .join(' ')
        .toLowerCase();
      if (tags.includes('groovy')) {
        return true;
      }
      // Older Unomi builds register Groovy action types with empty tags.
      const itemTags = (item.tags as string[] | undefined) ?? [];
      const systemTags = (item.systemTags as string[] | undefined) ?? [];
      return itemTags.length === 0 && systemTags.length === 0;
    })
    .map((item, index) => {
      const meta = (item.metadata as Record<string, unknown> | undefined) || {};
      const id = String(meta.id || item.id || item.itemId || `groovy-${index}`);
      return {
        id,
        name: String(meta.name || item.name || id),
        deployed: true,
      };
    });
}
