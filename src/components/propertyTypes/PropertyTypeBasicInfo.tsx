import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import type { PropertyType } from '@/services/client/unomi-types';

export interface PropertyTypeBasicInfoProps {
  formData: Partial<PropertyType>;
  updateField: (field: string, value: unknown) => void;
  isEditing: boolean;
}

const VALUE_TYPES = [
  'string',
  'integer',
  'long',
  'double',
  'boolean',
  'date',
  'email',
  'set',
  'json',
] as const;

const TARGETS = ['profiles', 'sessions', 'events', 'personas'] as const;

/**
 * Basic information editor for property types (id, name, description, value type).
 */
export default function PropertyTypeBasicInfo({
  formData,
  updateField,
  isEditing,
}: PropertyTypeBasicInfoProps) {
  const metadata = formData.metadata;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="propertyTypeId">Property ID *</Label>
          <Input
            id="propertyTypeId"
            value={metadata?.id || ''}
            onChange={(e) => updateField('metadata.id', e.target.value.trim())}
            placeholder="e.g. firstName"
            disabled={isEditing}
            data-testid="property-type-id"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="propertyTypeName">Display name *</Label>
          <Input
            id="propertyTypeName"
            value={metadata?.name || ''}
            onChange={(e) => updateField('metadata.name', e.target.value)}
            placeholder="e.g. First name"
            data-testid="property-type-name"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="propertyTypeDescription">Description</Label>
        <Textarea
          id="propertyTypeDescription"
          value={metadata?.description || ''}
          onChange={(e) => updateField('metadata.description', e.target.value)}
          placeholder="What this property stores"
          rows={2}
          data-testid="property-type-description"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Value type *</Label>
          <Select
            value={formData.type || 'string'}
            onValueChange={(value) => updateField('type', value)}
          >
            <SelectTrigger data-testid="property-type-value-type">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              {VALUE_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Target *</Label>
          <Select
            value={formData.target || 'profiles'}
            onValueChange={(value) => updateField('target', value)}
          >
            <SelectTrigger data-testid="property-type-target">
              <SelectValue placeholder="Select target" />
            </SelectTrigger>
            <SelectContent>
              {TARGETS.map((target) => (
                <SelectItem key={target} value={target}>
                  {target}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="propertyTypeDefault">Default value</Label>
          <Input
            id="propertyTypeDefault"
            value={formData.defaultValue != null ? String(formData.defaultValue) : ''}
            onChange={(e) => updateField('defaultValue', e.target.value)}
            placeholder="Optional default"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="propertyTypeRank">Rank</Label>
          <Input
            id="propertyTypeRank"
            type="number"
            value={formData.rank ?? 100}
            onChange={(e) => updateField('rank', Number(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-6">
        <div className="flex items-center gap-2">
          <Switch
            id="propertyTypeMultivalued"
            checked={Boolean(formData.multivalued)}
            onCheckedChange={(checked) => updateField('multivalued', checked)}
          />
          <Label htmlFor="propertyTypeMultivalued">Multivalued</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="propertyTypeProtected"
            checked={Boolean(formData.protected)}
            onCheckedChange={(checked) => updateField('protected', checked)}
          />
          <Label htmlFor="propertyTypeProtected">Protected</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="propertyTypeEnabled"
            checked={metadata?.enabled !== false}
            onCheckedChange={(checked) => updateField('metadata.enabled', checked)}
          />
          <Label htmlFor="propertyTypeEnabled">Enabled</Label>
        </div>
      </div>
    </div>
  );
}
