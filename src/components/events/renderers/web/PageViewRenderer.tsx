import { UnomiEvent } from '@/services/client/UnomiClientService';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/utils/dateTime';

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function pageViewLabel(event: UnomiEvent): string {
  const properties = event.properties ?? {};
  const target = event.target ?? {};
  const targetProperties =
    target.properties && typeof target.properties === 'object'
      ? (target.properties as Record<string, unknown>)
      : {};
  const pageInfo =
    targetProperties.pageInfo && typeof targetProperties.pageInfo === 'object'
      ? (targetProperties.pageInfo as Record<string, unknown>)
      : {};
  return (
    asString(pageInfo.pageName) ||
    asString(properties.title) ||
    asString(pageInfo.pagePath) ||
    asString(properties.pagePath) ||
    asString(properties.url) ||
    asString(pageInfo.destinationURL) ||
    asString(target.itemId)
  );
}

export function PageViewRenderer({ event, compact }: { event: UnomiEvent, compact: boolean }) {
  const { t } = useTranslation();

  if (compact) {
    const { date, time } = formatDateTime(event.timeStamp);
    const path = pageViewLabel(event);
    return (
      <div className="flex items-center space-x-3 p-2">
        <div className="min-w-[108px] text-foreground">
          <div className="text-xs font-medium">{date}</div>
          <div className="text-xs text-muted-foreground">{time}</div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-foreground">{t('Page View')}</div>
          {path ? (
            <p className="text-xs text-muted-foreground truncate">{path}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 border rounded-lg shadow-md bg-card">
      <h2 className="text-xl font-bold">{t('Event Type')}: {t('Page View')}</h2>
      <div>
        <span className="font-semibold">{t('URL')}:</span>
        <span className="ml-2">{pageViewLabel(event) || String(event.properties?.url ?? '')}</span>
      </div>
      <div>
        <span className="font-semibold">{t('Page Title')}:</span>
        <span className="ml-2">{pageViewLabel(event)}</span>
      </div>
      <div>
        <span className="font-semibold">{t('Timestamp')}:</span>
        <span className="ml-2">{new Date(event.timeStamp).toLocaleString()}</span>
      </div>
      <div>
        <span className="font-semibold">{t('User ID')}:</span>
        <span className="ml-2">{String(event.properties?.userId ?? 'N/A')}</span>
      </div>
    </div>
  );
} 