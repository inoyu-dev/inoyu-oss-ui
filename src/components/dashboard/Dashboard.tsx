import React, { useRef, useEffect, useState } from 'react';
import { useTranslation } from 'next-i18next/pages';
import RealtimeData from './RealtimeData';
import { EventList } from '../events/EventList';

/**
 * Open-source home. Live Unomi counts, then the charts and the recent event list.
 */
const Dashboard: React.FC = () => {
  const { t } = useTranslation('common');
  const [isLoading, setIsLoading] = useState(true);
  const dashboardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Small delay so child components can initialise
    const timer = setTimeout(() => setIsLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-info mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('Loading dashboard...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={dashboardRef} className="flex flex-col gap-6 p-6" data-testid="dashboard">
      <div data-testid="dashboard-realtime-data">
        <RealtimeData />
      </div>
      <div className="min-h-80">
        <EventList
          condition={{ type: 'matchAllCondition' }}
          limit={8}
          defaultRefreshInterval={30000}
        />
      </div>
    </div>
  );
};

export default Dashboard;
