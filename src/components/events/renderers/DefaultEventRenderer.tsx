import { UnomiEvent } from '@/services/client/UnomiClientService';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/utils/dateTime';

function compactEventLabel(value: unknown): string {
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['pageName', 'name', 'title', 'itemId', 'dealName']) {
      if (typeof record[key] === 'string' && record[key]) {
        return record[key] as string;
      }
    }
    const pageInfo = record.pageInfo;
    if (pageInfo && typeof pageInfo === 'object' && typeof (pageInfo as Record<string, unknown>).pageName === 'string') {
      return (pageInfo as Record<string, unknown>).pageName as string;
    }
  }
  return '';
}

function formatEventType(eventType: string): string {
  return eventType
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (char) => char.toUpperCase());
}

export function DefaultEventRenderer({ event, compact }: { event: UnomiEvent, compact: boolean }) {
  const { t } = useTranslation();

  if (compact) {
    const { date, time } = formatDateTime(event.timeStamp);
    const subtitle =
      compactEventLabel(event.target) ||
      compactEventLabel(event.properties) ||
      compactEventLabel(event.profileId) ||
      t('No target item');
    return (
      <div className="flex items-center space-x-3 p-2">
        <div className="min-w-[108px] text-foreground">
          <div className="text-xs font-medium">{date}</div>
          <div className="text-xs text-muted-foreground">{time}</div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-foreground">{formatEventType(event.eventType)}</div>
          <span className="text-xs text-muted-foreground truncate">
            {subtitle}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-2">
        <span className="font-semibold">{t('Event Type')}:</span>
        <span>{event.eventType}</span>
      </div>

      <div>
        <span className="font-semibold">{t('Event ID')}:</span>
        <span className="ml-2">{event.itemId}</span>
      </div>

      {event.target && (
        <div>
          <span className="font-semibold">{t('Target')}:</span>
          <pre className="mt-2 p-2 bg-muted rounded-md overflow-x-auto">
            {JSON.stringify(event.target, null, 2)}
          </pre>
        </div>
      )}

      {event.source && (
        <div>
          <span className="font-semibold">{t('Source')}:</span>
          <pre className="mt-2 p-2 bg-muted rounded-md overflow-x-auto">
            {JSON.stringify(event.source, null, 2)}
          </pre>
        </div>
      )}

      {event.properties && Object.keys(event.properties).length > 0 && (
        <div>
          <span className="font-semibold">{t('Properties')}:</span>
          <pre className="mt-2 p-2 bg-muted rounded-md overflow-x-auto">
            {JSON.stringify(event.properties, null, 2)}
          </pre>
        </div>
      )}

      <div>
        <span className="font-semibold">{t('Timestamp')}:</span>
        <span className="ml-2">
          {new Date(event.timeStamp).toLocaleString()}
        </span>
      </div>
    </div>
  );
} 