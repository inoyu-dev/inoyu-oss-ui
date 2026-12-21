import React, { useRef } from 'react';
import RealtimeData from './RealtimeData';
import { EventList } from '../events/EventList';

/**
 * Open-source home. Live Unomi counts, then the charts and the recent event list.
 */
const Dashboard: React.FC = () => {
  const dashboardRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={dashboardRef} className="flex flex-col gap-6 p-6" data-testid="dashboard">
      <RealtimeData />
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
