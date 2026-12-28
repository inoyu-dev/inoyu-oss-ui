import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next/pages';
import { useTheme } from '@/contexts/ThemeContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Moon, Sun, Monitor, Palette, Settings as SettingsIcon } from 'lucide-react';
import Layout from '@/components/layout/Layout';
import ProtectedRoute from '@/components/ProtectedRoute';

const PREFS_KEY = 'inoyu-ui-prefs';

interface UiPrefs {
  notifications: boolean;
  animations: boolean;
  locale: string;
}

const DEFAULT_PREFS: UiPrefs = {
  notifications: false,
  animations: true,
  locale: 'en',
};

function readPrefs(): UiPrefs {
  if (typeof window === 'undefined') {
    return DEFAULT_PREFS;
  }
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UiPrefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function applyPrefs(prefs: UiPrefs) {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.classList.toggle('reduce-motion', !prefs.animations);
  document.documentElement.lang = prefs.locale;
}

const SettingsPage: React.FC = () => {
  const { t } = useTranslation('common');
  const { theme, setTheme, resolvedTheme } = useTheme();
  const router = useRouter();
  const [prefs, setPrefs] = useState<UiPrefs>(DEFAULT_PREFS);

  useEffect(() => {
    const loaded = readPrefs();
    setPrefs(loaded);
    applyPrefs(loaded);
  }, []);

  const updatePrefs = (patch: Partial<UiPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    applyPrefs(next);
  };

  const handleNotifications = async (enabled: boolean) => {
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    updatePrefs({ notifications: enabled });
  };

  const handleLocale = async (locale: string) => {
    updatePrefs({ locale });
    await router.push(router.asPath, router.asPath, { locale });
  };

  return (
    <ProtectedRoute>
      <Layout>
        <div className="max-w-6xl mx-auto py-4 space-y-4" data-testid="settings-page">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <SettingsIcon className="h-8 w-8" />
            {t('Settings')}
          </h1>
          <p className="text-muted-foreground mt-1">
            {t('Customize your application preferences')}
          </p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              {t('Appearance')}
            </CardTitle>
            <CardDescription>
              {t('Choose your preferred color scheme and theme')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-base font-semibold">{t('Theme')}</Label>
              <RadioGroup value={theme} onValueChange={(value) => setTheme(value as 'light' | 'dark' | 'system')} data-testid="theme-selector">
                <div className="flex items-center space-x-2 px-3 py-2.5 rounded-lg border hover:bg-accent/50 transition-colors">
                  <RadioGroupItem value="light" id="light" />
                  <Label htmlFor="light" className="flex-1 flex items-center gap-3 cursor-pointer">
                    <Sun className="h-5 w-5" />
                    <div>
                      <div className="font-medium">{t('Light')}</div>
                      <div className="text-sm text-muted-foreground">{t('Use light theme')}</div>
                    </div>
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2 px-3 py-2.5 rounded-lg border hover:bg-accent/50 transition-colors">
                  <RadioGroupItem value="dark" id="dark" />
                  <Label htmlFor="dark" className="flex-1 flex items-center gap-3 cursor-pointer">
                    <Moon className="h-5 w-5" />
                    <div>
                      <div className="font-medium">{t('Dark')}</div>
                      <div className="text-sm text-muted-foreground">{t('Use dark theme')}</div>
                    </div>
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2 px-3 py-2.5 rounded-lg border hover:bg-accent/50 transition-colors">
                  <RadioGroupItem value="system" id="system" />
                  <Label htmlFor="system" className="flex-1 flex items-center gap-3 cursor-pointer">
                    <Monitor className="h-5 w-5" />
                    <div>
                      <div className="font-medium">{t('System')}</div>
                      <div className="text-sm text-muted-foreground">
                        {t('Match your device theme')}
                        {theme === 'system' && (
                          <span className="ml-2 text-xs">(Currently: {resolvedTheme})</span>
                        )}
                      </div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label className="text-base font-semibold">{t('Preview')}</Label>
              <div className="px-3 py-2.5 rounded-lg border bg-card">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">{t('Current Theme')}:</span>
                    <span className="font-medium capitalize">{resolvedTheme}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">{t('Theme Preference')}:</span>
                    <span className="font-medium capitalize">{theme}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>{t('Preferences')}</CardTitle>
            <CardDescription>
              {t('Additional application preferences')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notifications">{t('Notifications')}</Label>
                <div className="text-sm text-muted-foreground">
                  {t('Enable browser notifications')}
                </div>
              </div>
              <Switch
                id="notifications"
                checked={prefs.notifications}
                onCheckedChange={(checked) => void handleNotifications(checked)}
              />
            </div>
            
            <Separator />
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="animations">{t('Animations')}</Label>
                <div className="text-sm text-muted-foreground">
                  {t('Enable smooth animations and transitions')}
                </div>
              </div>
              <Switch
                id="animations"
                checked={prefs.animations}
                onCheckedChange={(checked) => updatePrefs({ animations: checked })}
              />
            </div>

            <Separator />

            <div className="flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <Label htmlFor="language">{t('Language')}</Label>
                <div className="text-sm text-muted-foreground">
                  {t('Choose the interface language')}
                </div>
              </div>
              <Select value={prefs.locale} onValueChange={(value) => void handleLocale(value)}>
                <SelectTrigger id="language" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="es">Español</SelectItem>
                  <SelectItem value="de">Deutsch</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
        </div>
        </div>
      </Layout>
    </ProtectedRoute>
  );
};

export default SettingsPage;
