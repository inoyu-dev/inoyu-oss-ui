import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next/pages'
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { Check, ChevronsUpDown, Info } from "lucide-react"
import { cn } from "@/lib/utils"
import { buildProfileSearchCondition } from "@/lib/profile-search"
import { getAllSegments } from "@/services/client/SegmentService"

const PAGE_SIZE = 50;

function profileDisplayName(profile: Profile): string {
  const firstName = typeof profile.properties.firstName === 'string' ? profile.properties.firstName.trim() : '';
  const lastName = typeof profile.properties.lastName === 'string' ? profile.properties.lastName.trim() : '';
  const fullName = `${firstName} ${lastName}`.trim();
  if (fullName) {
    return fullName;
  }
  if (typeof profile.properties.email === 'string' && profile.properties.email.trim()) {
    return profile.properties.email;
  }
  return 'Anonymous visitor';
}

function formatUpdatedAt(value?: string): string {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface Profile {
  itemId: string;
  properties: {
    firstName: string;
    lastName: string;
    email: string;
    engagementScore?: number;
    lastActivityDate?: string;
    lifetimeValue?: number;
    [key: string]: string | number | undefined;
  };
  systemProperties: {
    lastUpdated: string;  // or Date, depending on your data type
  };
  segments: string[];
}

interface ProfileResponse {
  list: Profile[];
  totalSize: number;
  offset: number;
  pageSize: number;
}

interface Condition {
  field: string;
  operator: string;
  value: string;
}

const operators = ["equals", "contains", "startsWith", "endsWith", "greaterThan", "lessThan"];

export const ProfileList: React.FC = () => {
  const { t } = useTranslation('common')
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchConditions, setSearchConditions] = useState<Condition[]>([
    { field: '', operator: 'equals', value: '' },
  ])
  const [appliedConditions, setAppliedConditions] = useState<Condition[]>([])
  const [availableFields, setAvailableFields] = useState<string[]>(['itemId'])
  const [segmentNames, setSegmentNames] = useState<Record<string, string>>({})
  const [offset, setOffset] = useState(0)
  const [totalSize, setTotalSize] = useState(0)
  const router = useRouter()

  const fetchProfiles = async (nextOffset: number, conditions: Condition[], signal?: AbortSignal) => {
    try {
      setLoading(true);
      const searchBody = JSON.stringify({
          condition: buildProfileSearchCondition(conditions),
          offset: nextOffset,
          limit: PAGE_SIZE,
          sortby: 'systemProperties.lastUpdated:desc',
      });
      const searchInit = {
        method: 'POST' as const,
        headers: {
          'Content-Type': 'application/json',
        },
        signal,
        body: searchBody,
      };
      let response = await fetch('/api/cxs/profiles/search', searchInit);
      if (response.status === 401) {
        response = await fetch('/api/cxs/profiles/search', searchInit);
      }
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data: ProfileResponse = await response.json();
      const list = (Array.isArray(data.list) ? data.list : []).map((profile) => ({
        ...profile,
        properties: profile.properties ?? { firstName: '', lastName: '', email: '' },
        segments: Array.isArray(profile.segments) ? profile.segments : [],
      }));
      setProfiles(list);
      setTotalSize(typeof data.totalSize === 'number' ? data.totalSize : list.length);
      setOffset(typeof data.offset === 'number' ? data.offset : nextOffset);

      const fields = new Set<string>(['itemId', ...availableFields]);
      list.forEach((profile) => {
        Object.keys(profile.properties).forEach((key) => fields.add(key));
      });
      setAvailableFields(Array.from(fields));
      setError(null);
    } catch (error) {
      if (signal?.aborted) return;
      console.warn('Error fetching profiles:', error);
      setError(t('Failed to fetch profiles'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    void fetchProfiles(0, [], controller.signal);
    void getAllSegments(0, 100)
      .then((segments) => {
        const names: Record<string, string> = {};
        for (const segment of segments) {
          if (segment.id) {
            names[segment.id] = segment.name || segment.id;
          }
        }
        setSegmentNames(names);
      })
      .catch(() => undefined);
    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only fetch
  }, []);

  const segmentLabel = (segmentId: string) => segmentNames[segmentId] || segmentId;

  const handleSearch = () => {
    setAppliedConditions(searchConditions);
    void fetchProfiles(0, searchConditions);
  };

  const addCondition = () => {
    setSearchConditions([...searchConditions, { field: "", operator: "equals", value: "" }]);
  };

  const updateCondition = (index: number, field: keyof Condition, value: string) => {
    const newConditions = [...searchConditions];
    newConditions[index][field] = value;
    setSearchConditions(newConditions);
  };

  const removeCondition = (index: number) => {
    const newConditions = searchConditions.filter((_, i) => i !== index);
    setSearchConditions(
      newConditions.length > 0 ? newConditions : [{ field: '', operator: 'equals', value: '' }]
    );
  };

  const navigateToProfile = (itemId: string) => {
    router.push(`/profiles/${itemId}`);
  };

  if (loading) {
    return (
      <div className="space-y-6" data-testid="profiles-list">
        <div>
          <h1 className="text-3xl font-bold">{t('Profiles')}</h1>
          <p className="text-muted-foreground">{t('Search, review, and open customer profiles')}</p>
        </div>
        <p>{t('Loading profiles...')}</p>
      </div>
    )
  }
  if (error) {
    return (
      <div className="space-y-6" data-testid="profiles-list">
        <div>
          <h1 className="text-3xl font-bold">{t('Profiles')}</h1>
          <p className="text-muted-foreground">{t('Search, review, and open customer profiles')}</p>
        </div>
        <p>{t('Error')}: {error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6" data-testid="profiles-list">
      <div>
        <h1 className="text-3xl font-bold">{t('Profiles')}</h1>
        <p className="text-muted-foreground">{t('Search, review, and open customer profiles')}</p>
      </div>
    <Card className="w-full">
      <CardHeader className="sr-only">
        <span>{t('Profiles')}</span>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="search-profiles-button">{t('Search Profiles')}</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>{t('Search Profiles')}</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                {searchConditions.map((condition, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-[200px] justify-between"
                        >
                          {condition.field || t("Select field")}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[200px] p-0">
                        <Command>
                          <CommandInput placeholder={t("Search field...")} />
                          <CommandList>
                            <CommandEmpty>{t('No field found.')}</CommandEmpty>
                            <CommandGroup>
                              {availableFields.map((field) => (
                                <CommandItem
                                  key={field}
                                  value={field}
                                  onSelect={() => updateCondition(index, "field", field)}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      condition.field === field ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  {field}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <Select onValueChange={(value) => updateCondition(index, "operator", value)}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue placeholder={t('Operator')} />
                      </SelectTrigger>
                      <SelectContent>
                        {operators.map(op => (
                          <SelectItem key={op} value={op}>{op}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      className="min-w-[160px] flex-1"
                      placeholder={t('Value')}
                      value={condition.value}
                      onChange={(e) => updateCondition(index, "value", e.target.value)}
                    />
                    <Button onClick={() => removeCondition(index)} variant="destructive">{t('Remove')}</Button>
                  </div>
                ))}
                <Button onClick={addCondition}>{t('Add Condition')}</Button>
              </div>
              <Button onClick={handleSearch} data-testid="apply-profile-search">{t('Search')}</Button>
            </DialogContent>
          </Dialog>
        </div>
        {profiles.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground" data-testid="profiles-empty-state">
            <p>{t('No profiles found')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
          <Table data-testid="profiles-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t('Name')}</TableHead>
                <TableHead>{t('Email')}</TableHead>
                <TableHead>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="cursor-help">
                        {t('Engagement Score')} <Info className="inline-block w-4 h-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('Engagement score tooltip')}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </TableHead>
                <TableHead>{t('Last Updated')}</TableHead>
                <TableHead>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger className="cursor-help">
                        {t('LTV')} <Info className="inline-block w-4 h-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('Lifetime Value in USD')}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </TableHead>
                <TableHead>{t('Segments')}</TableHead>
                <TableHead>{t('Action')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map(profile => (
                <TableRow key={profile.itemId} data-testid={`profile-item-${profile.itemId}`}>
                  <TableCell className="whitespace-nowrap">{profileDisplayName(profile)}</TableCell>
                  <TableCell className="whitespace-nowrap">{profile.properties.email || '—'}</TableCell>
                  <TableCell>
                    {profile.properties.engagementScore !== undefined ? (
                      <span className={`font-bold ${getEngagementScoreColor(profile.properties.engagementScore)}`}>
                        {profile.properties.engagementScore}
                      </span>
                    ) : 'N/A'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatUpdatedAt(profile.systemProperties?.lastUpdated)}</TableCell>
                  <TableCell>
                    {profile.properties.lifetimeValue !== undefined ? 
                      `$${profile.properties.lifetimeValue.toFixed(2)}` : 'N/A'}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-nowrap items-center gap-1">
                      {profile.segments.slice(0, 2).map((segment, index) => (
                        <Badge key={index} variant="secondary" className="whitespace-nowrap">{segmentLabel(segment)}</Badge>
                      ))}
                      {profile.segments.length > 2 && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Badge variant="secondary" className="whitespace-nowrap">+{profile.segments.length - 2}</Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>{profile.segments.slice(2).map(segmentLabel).join(', ')}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button onClick={() => navigateToProfile(profile.itemId)} data-testid={`view-profile-${profile.itemId}`}>{t('View Profile')}</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {totalSize === 0
              ? t('0 profiles')
              : `${offset + 1}–${Math.min(offset + profiles.length, totalSize)} / ${totalSize}`}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              data-testid="profiles-page-prev"
              disabled={offset === 0 || loading}
              onClick={() => void fetchProfiles(Math.max(0, offset - PAGE_SIZE), appliedConditions)}
            >
              {t('Previous')}
            </Button>
            <Button
              variant="outline"
              data-testid="profiles-page-next"
              disabled={offset + PAGE_SIZE >= totalSize || loading}
              onClick={() => void fetchProfiles(offset + PAGE_SIZE, appliedConditions)}
            >
              {t('Next')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
    </div>
  )
}

function getEngagementScoreColor(score: number): string {
  if (score >= 80) return 'text-success';
  if (score >= 60) return 'text-warning';
  return 'text-muted-foreground';
}

export default ProfileList;