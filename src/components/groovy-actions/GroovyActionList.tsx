import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Code,
  FileCode2,
  Eye,
  RefreshCw,
  Search,
  ChevronRight,
  ChevronDown,
  Plus,
  Play,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { type GroovyActionSummary } from '@/lib/groovy-actions';
import { createRule, deleteRule } from '@/services/client/UnomiClientService';
import GroovyActionEditor from './GroovyActionEditor';

type GroovyAction = GroovyActionSummary;

async function loadGroovyActions(): Promise<GroovyAction[]> {
  const res = await fetch('/api/groovy-actions');
  if (!res.ok) {
    throw new Error(`Failed to list groovy actions (${res.status})`);
  }
  return (await res.json()) as GroovyAction[];
}

const GroovyActionList: React.FC = () => {
  const [actions, setActions] = useState<GroovyAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedActions, setExpandedActions] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const [editingAction, setEditingAction] = useState<GroovyAction | null>(null);
  const [testingAction, setTestingAction] = useState<GroovyAction | null>(null);
  const [testResult, setTestResult] = useState<string>('');
  const [testProfileId, setTestProfileId] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const { t } = useTranslation();
  const { featureFlags } = useFeatureFlags();
  const canUse = featureFlags.groovyActions;

  const fetchActions = useCallback(async () => {
    if (!canUse) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setActions(await loadGroovyActions());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch groovy actions');
      console.error('Error fetching groovy actions:', err);
      setActions([]);
    } finally {
      setLoading(false);
    }
  }, [canUse]);

  const toggleActionExpansion = (actionId: string) => {
    const newExpanded = new Set(expandedActions);
    if (newExpanded.has(actionId)) {
      newExpanded.delete(actionId);
    } else {
      newExpanded.add(actionId);
    }
    setExpandedActions(newExpanded);
  };

  const handleDelete = async (actionId: string) => {
    if (!confirm(t('Are you sure you want to delete this groovy action?'))) {
      return;
    }
    try {
      const res = await fetch(`/api/cxs/groovyActions/${encodeURIComponent(actionId)}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) {
        throw new Error(`Failed to delete groovy action (${res.status})`);
      }
      await fetchActions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete groovy action');
    }
  };

  const handleTest = async (action: GroovyAction) => {
    setTestingAction(action);
    setTestResult(t('Checking deployment...'));
    setTestProfileId('');
    try {
      const detail = await fetch(`/api/cxs/groovyActions/${encodeURIComponent(action.id)}`);
      let script = action.script || '';
      if (detail.ok) {
        const body = (await detail.json()) as { script?: string };
        script = body.script || script;
      }
      const typesRes = await fetch('/api/groovy-actions');
      const types = typesRes.ok ? ((await typesRes.json()) as Array<{ id?: string }>) : [];
      const registered = types.some((type) => type.id === action.id);
      setTestResult(
        [
          registered ? t('Action type is registered in Unomi.') : t('Action type was not found in Unomi definitions.'),
          script ? t('Script source is available for review.') : t('Script source is not available from this Unomi version.'),
          t('Attach this action to a rule to run it against live events.'),
        ].join(' ')
      );
      setTestingAction({ ...action, script });
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : t('Test failed'));
    }
  };

  const handleExecute = async () => {
    if (!testingAction) {
      return;
    }
    const profileId = testProfileId.trim();
    if (!profileId) {
      setTestResult(t('Choose a profile before running this action.'));
      return;
    }
    if (!confirm(t('Run this Groovy action against the selected profile?'))) {
      return;
    }
    const ruleId = `groovy-test-${testingAction.id}-${Date.now()}`;
    const eventType = `groovyTest${Date.now()}`;
    setTestBusy(true);
    try {
      await createRule({
        metadata: {
          id: ruleId,
          name: ruleId,
          scope: 'systemscope',
          enabled: true,
        },
        condition: {
          type: 'eventTypeCondition',
          parameterValues: { eventTypeId: eventType },
        },
        actions: [{ type: testingAction.id, parameterValues: {} }],
      });
      const response = await fetch('/api/cxs/eventcollector', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: ruleId,
          profileId,
          events: [
            {
              eventType,
              scope: 'systemscope',
              source: { itemId: 'inoyu-ui', itemType: 'site', scope: 'systemscope' },
            },
          ],
        }),
      });
      if (!response.ok) {
        throw new Error(`Event collector returned ${response.status}`);
      }
      setTestResult(t('The action ran against the selected profile. Check the profile and server logs for the result.'));
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : t('Test failed'));
    } finally {
      try {
        await deleteRule(ruleId);
      } catch {
        // Temporary rule cleanup is best-effort.
      }
      setTestBusy(false);
    }
  };

  const filteredActions = actions.filter(action => {
    return action.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
           action.id.toLowerCase().includes(searchTerm.toLowerCase());
  });

  useEffect(() => {
    fetchActions();
  }, [fetchActions]);

  if (!canUse) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">{t('Groovy Actions')}</h1>
        <Alert>
          <AlertTitle>{t('Feature Unavailable')}</AlertTitle>
          <AlertDescription>
            {t('Groovy actions are not available in this deployment type.')}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading groovy actions...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">{t('Groovy Actions')}</h1>
        <Button onClick={() => {
          setEditingAction(null);
          setShowEditor(true);
        }}>
          <Plus className="h-4 w-4 mr-2" />
          {t('Deploy Action')}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="sr-only">{t('Groovy Actions')}</CardTitle>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-text" />
                <Input
                  placeholder={t('Search actions...')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-64"
                />
              </div>
              <Button variant="outline" size="sm" onClick={fetchActions}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredActions.length === 0 ? (
            <div className="grid place-items-center py-12 text-center">
              <FileCode2 className="mb-3 h-10 w-10 text-muted-foreground" />
              <p className="text-sm font-medium">
                {searchTerm ? t('No actions match your search') : t('No groovy actions yet')}
              </p>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {searchTerm
                  ? t('Try a different name or clear the search.')
                  : t('Deploy a Groovy action to add custom automation that Unomi can run from rules.')}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredActions.map((action) => (
                <Card key={action.id} className="border">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3 flex-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleActionExpansion(action.id)}
                        >
                          {expandedActions.has(action.id) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                        <Code className="h-5 w-5 text-teal-600" />
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <h3 className="font-semibold">{action.name}</h3>
                            {action.deployed && (
                              <Badge variant="default">{t('Deployed')}</Badge>
                            )}
                          </div>
                          <div className="flex items-center space-x-4 mt-2 text-muted-foreground">
                            <span>ID: {action.id}</span>
                            {action.scope && <span>Scope: {action.scope}</span>}
                            {action.version && <span>Version: {action.version}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingAction(action);
                            setShowEditor(true);
                          }}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          {t('View')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => void handleTest(action)}>
                          <Play className="h-4 w-4 mr-2" />
                          {t('Test')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => void handleDelete(action.id)}>
                          <Trash2 className="h-4 w-4 mr-2" />
                          {t('Delete')}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {showEditor && (
        <GroovyActionEditor
          action={editingAction}
          isOpen={showEditor}
          onClose={() => {
            setShowEditor(false);
            setEditingAction(null);
          }}
          onSave={() => {
            fetchActions();
            setShowEditor(false);
            setEditingAction(null);
          }}
        />
      )}

      {testingAction && (
        <Dialog open={!!testingAction} onOpenChange={() => setTestingAction(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('Test')} {testingAction.name}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">{testResult}</p>
            {testingAction.script ? (
              <pre className="mt-3 max-h-64 overflow-auto rounded bg-muted p-3 text-xs">{testingAction.script}</pre>
            ) : null}
            <div className="mt-4 flex gap-2">
              <Input
                value={testProfileId}
                onChange={(event) => setTestProfileId(event.target.value)}
                placeholder={t('Profile ID')}
              />
              <Button disabled={testBusy || !testProfileId.trim()} onClick={() => void handleExecute()}>
                {t('Run on profile')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default GroovyActionList;
