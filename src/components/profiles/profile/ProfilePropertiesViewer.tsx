import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Pencil, Save, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import axios from 'axios';

interface ProfilePropertiesViewerProps {
  properties: Record<string, unknown>;
  profileId?: string;
  onSaved?: (properties: Record<string, unknown>) => void;
}

function formatPropertyLabel(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function setNestedValue(
  target: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const parts = path.split('.');
  const next = { ...target };
  let cursor: Record<string, unknown> = next;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const child = cursor[key];
    const copy =
      child && typeof child === 'object' && !Array.isArray(child)
        ? { ...(child as Record<string, unknown>) }
        : {};
    cursor[key] = copy;
    cursor = copy;
  }
  cursor[parts[parts.length - 1]] = value;
  return next;
}

export function ProfilePropertiesViewer({
  properties,
  profileId,
  onSaved,
}: ProfilePropertiesViewerProps) {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = React.useState('');
  const [expandedGroups, setExpandedGroups] = React.useState<string[]>([]);
  const [editingPath, setEditingPath] = React.useState<string | null>(null);
  const [draftValue, setDraftValue] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [localProperties, setLocalProperties] = React.useState(properties);

  React.useEffect(() => {
    setLocalProperties(properties);
  }, [properties]);

  const groupProperties = (props: Record<string, unknown>) => {
    const groups: Record<string, Record<string, unknown>> = {};

    const processObject = (obj: Record<string, unknown>, prefix: string = '') => {
      Object.entries(obj).forEach(([key, value]) => {
        const fullKey = prefix ? `${prefix}.${key}` : key;

        if (value && typeof value === 'object' && !Array.isArray(value)) {
          processObject(value as Record<string, unknown>, fullKey);
        } else {
          const parts = fullKey.split('.');
          const groupName = parts[0];
          const propertyName = parts.slice(1).join('.');

          if (!groups[groupName]) {
            groups[groupName] = {};
          }

          const finalPropertyName = propertyName || key;
          groups[groupName][finalPropertyName] = value;
        }
      });
    };

    processObject(props);
    return groups;
  };

  const toggleGroup = (groupName: string) => {
    setExpandedGroups((prev) =>
      prev.includes(groupName) ? prev.filter((g) => g !== groupName) : [...prev, groupName]
    );
  };

  const formatValue = (value: unknown): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return JSON.stringify(value, null, 2);
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
      }
    }
    return String(value);
  };

  const fullPathFor = (groupName: string, key: string) =>
    key === groupName || !key ? groupName : `${groupName}.${key}`;

  const startEdit = (path: string, value: unknown) => {
    if (!profileId) return;
    setEditingPath(path);
    setDraftValue(typeof value === 'string' ? value : formatValue(value));
  };

  const saveEdit = async () => {
    if (!profileId || !editingPath) return;
    setSaving(true);
    try {
      let parsed: unknown = draftValue;
      try {
        parsed = JSON.parse(draftValue);
      } catch {
        parsed = draftValue;
      }
      const nextProperties = setNestedValue({ ...localProperties }, editingPath, parsed);
      await axios.post(`/api/cxs/profiles`, {
        itemId: profileId,
        itemType: 'profile',
        properties: nextProperties,
      });
      setLocalProperties(nextProperties);
      setEditingPath(null);
      onSaved?.(nextProperties);
      toast({ title: 'Saved', description: `Updated ${editingPath}` });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not update profile',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!localProperties || typeof localProperties !== 'object') {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Profile Properties</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground py-8">
            <p>No properties available for this profile.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const groupedProperties = groupProperties(localProperties);
  const filteredGroups = Object.entries(groupedProperties).filter(([groupName, props]) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      groupName.toLowerCase().includes(searchLower) ||
      Object.entries(props).some(
        ([key, value]) =>
          key.toLowerCase().includes(searchLower) ||
          formatValue(value).toLowerCase().includes(searchLower)
      )
    );
  });

  return (
    <Card className="w-full">
      <CardHeader className="p-4 pb-2">
        <CardTitle className="flex items-center justify-between gap-4 flex-wrap">
          <span>Profile Properties</span>
          <div className="relative w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search properties..."
              className="pl-8"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <ScrollArea className="max-h-[calc(100vh-27rem)] pr-4 pb-1">
          {filteredGroups.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <p>No properties found matching your search.</p>
            </div>
          ) : (
            filteredGroups.map(([groupName, props]) => {
              const propertyEntries = Object.entries(props);
              const isScalarGroup =
                propertyEntries.length === 1 &&
                (propertyEntries[0][0] === groupName || propertyEntries[0][0] === '');

              const renderProperty = (key: string, value: unknown, label: string) => {
                const path = fullPathFor(groupName, key);
                const isEditing = editingPath === path;
                return (
                  <div key={key} className="px-2 py-1.5 hover:bg-accent/50 rounded-md">
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="font-medium text-sm">{label}</div>
                        <Input
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          data-testid="profile-property-edit"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => void saveEdit()}
                            disabled={saving}
                          >
                            <Save className="h-3.5 w-3.5 mr-1" />
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingPath(null)}
                            disabled={saving}
                          >
                            <X className="h-3.5 w-3.5 mr-1" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-[minmax(8rem,13rem)_minmax(0,1fr)_auto] items-center gap-3">
                        <div className="font-medium text-sm">{label}</div>
                        <pre className="text-sm text-muted-foreground whitespace-pre-wrap break-words">
                          {formatValue(value)}
                        </pre>
                        {profileId ? (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            aria-label={`Edit ${label}`}
                            onClick={() => startEdit(path, value)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              };

              if (isScalarGroup) {
                const [key, value] = propertyEntries[0];
                return (
                  <div key={groupName} className="mb-1 border-b border-border/60 last:border-0">
                    {renderProperty(key, value, formatPropertyLabel(groupName))}
                  </div>
                );
              }

              return (
              <div key={groupName} className="mb-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(groupName)}
                  className="flex items-center gap-2 w-full text-left p-1.5 hover:bg-accent rounded-md"
                >
                  <span className="transform transition-transform duration-200">
                    {expandedGroups.includes(groupName) ? '▼' : '▶'}
                  </span>
                  <h3 className="text-base font-semibold">{formatPropertyLabel(groupName)}</h3>
                  <span className="text-muted-foreground text-sm">
                    ({propertyEntries.length} {propertyEntries.length === 1 ? 'property' : 'properties'})
                  </span>
                </button>

                {expandedGroups.includes(groupName) && (
                  <div className="mt-2 pl-6">
                    {propertyEntries.map(([key, value]) =>
                      renderProperty(key, value, formatPropertyLabel(key))
                    )}
                  </div>
                )}
              </div>
              );
            })
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
