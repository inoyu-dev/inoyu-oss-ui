import React, { useState, useEffect } from 'react';
import { useTranslation } from 'next-i18next/pages';
import { LineChart, Line, PieChart, Pie, Scatter, ScatterChart, XAxis, YAxis, ZAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { User, Map, Calendar } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { getUnomiProfile, getProfileEvents, deleteProfile } from '@/services/client/UnomiClientService';
import { EventList } from '@/components/events/EventList';
import { ProfilePropertiesViewer } from './ProfilePropertiesViewer';
import { ProfileConsentViewer } from './ProfileConsentViewer';
import { useComponentRegistry } from '@/plugins/useComponentRegistry';
import { getChartColor } from '@/lib/chartColors';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useRouter } from 'next/router';

interface SegmentData {
  name: string;
  value: number;
}

interface ChannelData {
  channel: string;
  interactions: number;
}

interface UnomiProfile {
  itemId: string;
  properties: {
    firstName: string;
    lastName: string;
    email: string;
    city?: string;
    countryName?: string;
    firstVisit?: string;
    engagementScore?: number;
    lastActivityDate?: string;
    lifetimeValue?: number;
    [key: string]: unknown;
  };
  segments: string[];
  consent?: {
    [consentType: string]: {
      status: 'granted' | 'denied' | 'pending' | 'withdrawn';
      lastUpdate: string;
      expiration?: string;
      purpose?: string;
      legalBasis?: string;
      [key: string]: unknown;
    };
  };
}

interface UnomiProfileDashboardProps {
  profileId: string;
}

const UnomiProfileDashboard: React.FC<UnomiProfileDashboardProps> = ({ profileId }) => {
  const { t } = useTranslation('common');
  const { getComponent } = useComponentRegistry();
  const WishlistTabTrigger = getComponent<Record<string, never>>('profiles/wishlistTabTrigger');
  const WishlistTabContent = getComponent<{ profileId: string }>('profiles/wishlistTabContent');
  const PersonaAffinityTabTrigger = getComponent<Record<string, never>>('profiles/personaAffinityTabTrigger');
  const PersonaAffinityTabContent = getComponent<{ profileId: string }>('profiles/personaAffinityTabContent');
  const SessionReplayLink = getComponent<{ profileId: string }>('profiles/sessionReplayLink');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UnomiProfile | null>(null);
  const [segmentData, setSegmentData] = useState<SegmentData[]>([]);
  const [channelData, setChannelData] = useState<ChannelData[]>([]);
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const router = useRouter();

  // Profile fetch effect
  useEffect(() => {
    if (!profileId) {
      return;
    }

    async function fetchProfile() {
      try {
        setLoading(true);
        const profileData = await getUnomiProfile(profileId);

        if (!profileData) {
          setError(t('Profile not found'));
          return;
        }

        setProfile(profileData);
        setError(null);

        const segments = Array.isArray(profileData.segments) ? profileData.segments : [];
        setSegmentData(
          segments.length > 0
            ? segments.map((name) => ({ name: String(name), value: 1 }))
            : []
        );
        try {
          const events = await getProfileEvents(
            {
              type: 'eventPropertyCondition',
              parameterValues: {
                propertyName: 'profileId',
                comparisonOperator: 'equals',
                propertyValue: profileId,
              },
            },
            200
          );
          const counts: Record<string, number> = {};
          for (const event of events) {
            const channel = event.scope || event.eventType || 'unknown';
            counts[channel] = (counts[channel] ?? 0) + 1;
          }
          setChannelData(
            Object.entries(counts).map(([channel, interactions]) => ({ channel, interactions }))
          );
        } catch (channelError) {
          console.warn('Could not load channel events:', channelError);
          setChannelData([]);
        }
      } catch (err) {
        console.error('Error in fetchProfile:', err);
        setError(err instanceof Error ? err.message : t('Failed to load profile'));
      } finally {
        setLoading(false);
      }
    }

    fetchProfile();
    // Intentionally omit `t` — i18n identity churn retriggers fetch and sticks loading.
  }, [profileId]);

  if (loading) {
    return (
      <div className="p-4">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="p-4">
        <Card>
          <CardContent className="py-8">
            <div className="text-center text-destructive">
              <h2 className="text-lg font-semibold mb-2">{t('Error')}</h2>
              <p>{error}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show not found state
  if (!profile) {
    return (
      <div className="p-4" data-testid="profile-not-found">
        <Card>
          <CardContent className="py-8">
            <div className="text-center">
              <h2 className="text-lg font-semibold mb-2">{t('Profile Not Found')}</h2>
              <p>{t('Could not find profile with ID', { id: profileId })}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const profileInfo = {
    name: [profile.properties.firstName, profile.properties.lastName].filter(Boolean).join(' ').trim()
      || profile.properties.email
      || 'Anonymous visitor',
    location: profile.properties.city || profile.properties.countryName || t('Unknown'),
    customerSince: profile.properties.firstVisit
      ? new Date(profile.properties.firstVisit).toLocaleDateString()
      : t('Unknown')
  };

  const handleDeleteProfile = async () => {
    try {
      await deleteProfile(profileId); // Call the delete function
      // Optionally, redirect or update the UI after deletion
      router.push('/profiles'); // Adjust the path as necessary
    } catch (error) {
      console.error('Error deleting profile:', error);
    }
  };

  return (
    <div className="p-4 space-y-3" data-testid="profile-detail">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t('Profile Dashboard')}</h1>
        <div className="flex items-center gap-2">
          {SessionReplayLink ? <SessionReplayLink profileId={profileId} /> : null}
          <Dialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="destructive">{t('Delete Profile')}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('Confirm Deletion')}</DialogTitle>
              </DialogHeader>
              <p>{t('Are you sure you want to delete this profile?')}</p>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>{t('Cancel')}</Button>
                <Button variant="destructive" onClick={handleDeleteProfile}>{t('Delete')}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle>{t('Profile Overview')}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex items-center space-x-2">
              <User size={24} />
              <span>{profileInfo.name}</span>
            </div>
            <div className="flex items-center space-x-2 mt-2">
              <Map size={24} />
              <span>{profileInfo.location}</span>
            </div>
            <div className="flex items-center space-x-2 mt-2">
              <Calendar size={24} />
              <span>{t('Customer since')}: {profileInfo.customerSince}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle>{t('Engagement Score')}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-3xl font-bold text-center">
              {profile.properties.engagementScore != null
                ? String(profile.properties.engagementScore)
                : '—'}
            </div>
            <p className="text-center text-muted-foreground text-sm">
              {profile.properties.engagementScore != null
                ? t('From profile properties')
                : t('No engagement score on this profile')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-2">
            <CardTitle>{t('Lifetime Value')}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-3xl font-bold text-center">
              {profile.properties.lifetimeValue != null
                ? `$${Number(profile.properties.lifetimeValue).toLocaleString()}`
                : '—'}
            </div>
            <p className="text-center text-muted-foreground text-sm">
              {profile.properties.lifetimeValue != null
                ? t('From profile properties')
                : t('No lifetime value on this profile')}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="properties">
        <TabsList>
          <TabsTrigger value="properties">{t('Properties')}</TabsTrigger>
          <TabsTrigger value="segments">{t('Segments')}</TabsTrigger>
          <TabsTrigger value="consent">{t('Consent')}</TabsTrigger>
          <TabsTrigger value="channels">{t('Channel Performance')}</TabsTrigger>
          <TabsTrigger value="events">{t('Events')}</TabsTrigger>
          {PersonaAffinityTabTrigger ? <PersonaAffinityTabTrigger /> : null}
          {WishlistTabTrigger ? <WishlistTabTrigger /> : null}
        </TabsList>

        <TabsContent value="events">
          <EventList
            condition={{
              type: 'eventPropertyCondition',
              parameterValues: {
                propertyName: 'profileId',
                comparisonOperator: 'equals',
                propertyValue: profileId,
              },
            }}
            limit={10}
            defaultRefreshInterval={30000}
          />
        </TabsContent>

        <TabsContent value="segments">
          <Card>
            <CardHeader>
              <CardTitle>{t('Customer Segmentation')}</CardTitle>
            </CardHeader>
            <CardContent>
              {segmentData.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('No segments on this profile')}</p>
              ) : (
                <ul className="space-y-2">
                  {segmentData.map((s) => (
                    <li key={s.name} className="text-sm rounded-md border px-3 py-2">
                      {s.name}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consent">
          {profile.consent && Object.keys(profile.consent).length > 0 ? (
            <ProfileConsentViewer consent={profile.consent} />
          ) : (
            <Card>
              <CardContent className="py-8 text-sm text-muted-foreground">
                {t('No consent records on this profile')}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="channels">
          <Card>
            <CardHeader>
              <CardTitle>{t('Channel Performance')}</CardTitle>
            </CardHeader>
            <CardContent>
              {channelData.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('Channel metrics appear when event aggregates are available')}
                </p>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart>
                    <XAxis dataKey="channel" name="Channel" />
                    <YAxis dataKey="interactions" name="Interactions" />
                    <ZAxis range={[100, 1000]} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Legend />
                    <Scatter name="Channel Performance" data={channelData} fill={getChartColor(0)} />
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="properties">
          <ProfilePropertiesViewer
            properties={profile.properties || {}}
            profileId={profileId}
            onSaved={(next) =>
              setProfile((prev) =>
                prev ? { ...prev, properties: next as UnomiProfile['properties'] } : prev
              )
            }
          />
        </TabsContent>
        {PersonaAffinityTabContent ? <PersonaAffinityTabContent profileId={profileId} /> : null}
        {WishlistTabContent ? <WishlistTabContent profileId={profileId} /> : null}
      </Tabs>

    </div>
  );
};

export default UnomiProfileDashboard;
