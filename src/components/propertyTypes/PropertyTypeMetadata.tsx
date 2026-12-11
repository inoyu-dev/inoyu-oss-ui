import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X } from 'lucide-react';
import type { PropertyType } from '@/services/client/unomi-types';

export interface PropertyTypeMetadataProps {
  formData: Partial<PropertyType>;
  updateField: (field: string, value: unknown) => void;
  tagInput: string;
  setTagInput: (v: string) => void;
  systemTagInput: string;
  setSystemTagInput: (v: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onAddSystemTag: () => void;
  onRemoveSystemTag: (tag: string) => void;
}

/**
 * Metadata editor for property types (scope, tags, system tags, visibility).
 */
export default function PropertyTypeMetadata({
  formData,
  updateField,
  tagInput,
  setTagInput,
  systemTagInput,
  setSystemTagInput,
  onAddTag,
  onRemoveTag,
  onAddSystemTag,
  onRemoveSystemTag,
}: PropertyTypeMetadataProps) {
  const metadata = formData.metadata;
  const tags = metadata?.tags || [];
  const systemTags = metadata?.systemTags || [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="propertyTypeScope">Scope</Label>
        <Input
          id="propertyTypeScope"
          value={metadata?.scope || 'systemscope'}
          onChange={(e) => updateField('metadata.scope', e.target.value.trim() || 'systemscope')}
          placeholder="systemscope"
          data-testid="property-type-scope"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="propertyTypeMergeStrategy">Merge strategy</Label>
        <Input
          id="propertyTypeMergeStrategy"
          value={formData.mergeStrategy || 'defaultMergeStrategy'}
          onChange={(e) => updateField('mergeStrategy', e.target.value)}
          placeholder="defaultMergeStrategy"
        />
      </div>

      <div className="space-y-2">
        <Label>Tags</Label>
        <div className="flex gap-2">
          <Input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddTag();
              }
            }}
            placeholder="Add a tag"
            data-testid="property-type-tag-input"
          />
          <Button type="button" variant="outline" onClick={onAddTag}>
            Add
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 min-h-[1.5rem]">
          {tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-1">
              {tag}
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                className="rounded-full hover:bg-muted"
                onClick={() => onRemoveTag(tag)}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>System tags</Label>
        <div className="flex gap-2">
          <Input
            value={systemTagInput}
            onChange={(e) => setSystemTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddSystemTag();
              }
            }}
            placeholder="Add a system tag"
            data-testid="property-type-system-tag-input"
          />
          <Button type="button" variant="outline" onClick={onAddSystemTag}>
            Add
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 min-h-[1.5rem]">
          {systemTags.map((tag) => (
            <Badge key={tag} variant="outline" className="gap-1">
              {tag}
              <button
                type="button"
                aria-label={`Remove system tag ${tag}`}
                className="rounded-full hover:bg-muted"
                onClick={() => onRemoveSystemTag(tag)}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(metadata?.hidden)}
            onChange={(e) => updateField('metadata.hidden', e.target.checked)}
          />
          Hidden
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(metadata?.readOnly)}
            onChange={(e) => updateField('metadata.readOnly', e.target.checked)}
          />
          Read-only
        </label>
      </div>
    </div>
  );
}
