import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { Save, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { savePersona, type UnomiPersonaListItem } from '@/services/client/UnomiClientService';

interface PersonaBuilderProps {
  persona?: UnomiPersonaListItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function PersonaBuilder({ persona, isOpen, onClose, onSave }: PersonaBuilderProps) {
  const { t } = useTranslation();
  const [personaId, setPersonaId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [propertiesJson, setPropertiesJson] = useState('{}');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setPersonaId(persona?.itemId || '');
    setFirstName(String(persona?.properties?.firstName ?? ''));
    setLastName(String(persona?.properties?.lastName ?? ''));
    setEmail(String(persona?.properties?.email ?? ''));
    setPropertiesJson(JSON.stringify(persona?.properties ?? {}, null, 2));
  }, [persona, isOpen]);

  const handleSave = async () => {
    const id = personaId.trim();
    if (!id) {
      toast({ title: 'Error', description: 'Persona ID is required', variant: 'destructive' });
      return;
    }

    let extra: Record<string, unknown> = {};
    try {
      extra = JSON.parse(propertiesJson || '{}') as Record<string, unknown>;
    } catch {
      toast({ title: 'Error', description: 'Properties must be valid JSON', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      await savePersona({
        itemId: id,
        itemType: 'persona',
        properties: {
          ...extra,
          firstName: firstName.trim() || extra.firstName,
          lastName: lastName.trim() || extra.lastName,
          email: email.trim() || extra.email,
        },
        segments: persona?.segments,
        scores: persona?.scores,
      });
      toast({ title: 'Success', description: persona ? 'Persona updated' : 'Persona created' });
      onSave();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save persona',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{persona ? t('Edit Persona') : t('Create Persona')}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="persona-id">{t('Persona ID')} *</Label>
            <Input
              id="persona-id"
              value={personaId}
              onChange={(event) => setPersonaId(event.target.value)}
              disabled={Boolean(persona)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="persona-first">{t('First name')}</Label>
              <Input id="persona-first" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="persona-last">{t('Last name')}</Label>
              <Input id="persona-last" value={lastName} onChange={(event) => setLastName(event.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="persona-email">{t('Email')}</Label>
            <Input id="persona-email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="persona-properties">{t('Properties JSON')}</Label>
            <Textarea
              id="persona-properties"
              value={propertiesJson}
              onChange={(event) => setPropertiesJson(event.target.value)}
              rows={8}
              className="font-mono text-sm"
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end space-x-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            <X className="mr-2 h-4 w-4" />
            {t('Cancel')}
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? t('Saving...') : t('Save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
