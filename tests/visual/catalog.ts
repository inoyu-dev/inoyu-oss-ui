/**
 * OSS UI visual catalog: every product screen plus usage demos.
 * Paths must match OSS routes.
 */

export type VisualShot = {
  id: string;
  path: string;
  title: string;
  caption: string;
  group: 'auth' | 'overview' | 'customer-data' | 'automation' | 'configuration' | 'system';
  readySelector?: string;
  public?: boolean;
  optional?: boolean;
  fullPage?: boolean;
};

export type DemoStep =
  | { action: 'goto'; path: string; readySelector?: string }
  | { action: 'click'; role?: string; name?: string | RegExp; testId?: string; text?: string | RegExp }
  | { action: 'fill'; testId?: string; label?: string | RegExp; value: string }
  | { action: 'wait'; ms?: number; selector?: string }
  | { action: 'login' }
  | { action: 'shot'; id: string; title: string };

export type VisualDemo = {
  id: string;
  title: string;
  caption: string;
  optional?: boolean;
  steps: DemoStep[];
};

export const VISUAL_SHOTS: VisualShot[] = [
  {
    id: 'login',
    path: '/login',
    title: 'Sign in',
    caption: 'Admin and tenant login',
    group: 'auth',
    public: true,
    readySelector: '[data-testid="login-submit"], form',
  },
  {
    id: 'setup',
    path: '/setup',
    title: 'First-run setup',
    caption: 'Create the first admin, or continue to login when setup is done',
    group: 'auth',
    public: true,
    readySelector: '[data-testid="setup-form"], [data-testid="setup-complete"]',
  },
  {
    id: 'home',
    path: '/',
    title: 'Home',
    caption: 'Overview of profiles, segments, and recent activity',
    group: 'overview',
    readySelector: 'text=Real-time Analytics',
    fullPage: true,
  },
  {
    id: 'profiles',
    path: '/profiles',
    title: 'Profiles',
    caption: 'Search and open customer profiles',
    group: 'customer-data',
    readySelector: 'text=Amelia Hart',
    fullPage: true,
  },
  {
    id: 'segments',
    path: '/segments',
    title: 'Segments',
    caption: 'Audience definitions used by rules and campaigns',
    group: 'customer-data',
    readySelector: 'main',
  },
  {
    id: 'personas',
    path: '/personas',
    title: 'Personas',
    caption: 'Persona profiles for targeting',
    group: 'customer-data',
    readySelector: 'main',
  },
  {
    id: 'user-lists',
    path: '/user-lists',
    title: 'User lists',
    caption: 'Static and dynamic lists',
    group: 'customer-data',
    readySelector: 'main',
  },
  {
    id: 'rules',
    path: '/rules',
    title: 'Rules',
    caption: 'Real-time rules that react to events',
    group: 'automation',
    readySelector: 'main',
    fullPage: true,
  },
  {
    id: 'goals',
    path: '/goals',
    title: 'Goals',
    caption: 'Conversion goals',
    group: 'automation',
    readySelector: 'main',
  },
  {
    id: 'campaigns',
    path: '/campaigns',
    title: 'Campaigns',
    caption: 'Campaign definitions',
    group: 'automation',
    readySelector: 'main',
  },
  {
    id: 'scoring',
    path: '/scoring',
    title: 'Scoring',
    caption: 'Scoring plans',
    group: 'automation',
    readySelector: 'main',
  },
  {
    id: 'property-types',
    path: '/property-types',
    title: 'Property types',
    caption: 'Profile and event property schema',
    group: 'configuration',
    readySelector: 'main',
    fullPage: true,
  },
  {
    id: 'json-schemas',
    path: '/json-schemas',
    title: 'JSON schemas',
    caption: 'JSON schema registry',
    group: 'configuration',
    readySelector: 'main',
    fullPage: true,
  },
  {
    id: 'scopes',
    path: '/scopes',
    title: 'Scopes',
    caption: 'Brand and site scopes',
    group: 'configuration',
    readySelector: 'main',
    fullPage: true,
  },
  {
    id: 'condition-types',
    path: '/condition-types',
    title: 'Condition types',
    caption: 'Condition type registry',
    group: 'configuration',
    readySelector: 'main',
    optional: true,
    fullPage: true,
  },
  {
    id: 'action-types',
    path: '/action-types',
    title: 'Action types',
    caption: 'Action type registry',
    group: 'configuration',
    readySelector: 'main',
    optional: true,
    fullPage: true,
  },
  {
    id: 'groovy-actions',
    path: '/groovy-actions',
    title: 'Groovy actions',
    caption: 'Uploaded Groovy actions',
    group: 'configuration',
    readySelector: 'main',
    optional: true,
  },
  {
    id: 'tenants',
    path: '/tenants',
    title: 'Tenants',
    caption: 'Tenant administration',
    group: 'system',
    readySelector: 'main',
  },
  {
    id: 'users',
    path: '/users',
    title: 'Users',
    caption: 'Operator directory and invites',
    group: 'system',
    readySelector: 'main',
    fullPage: true,
  },
  {
    id: 'settings',
    path: '/settings',
    title: 'Settings',
    caption: 'Theme and workspace preferences',
    group: 'system',
    readySelector: 'main',
    fullPage: true,
  },
];

export const VISUAL_DEMOS: VisualDemo[] = [
  {
    id: 'demo-login-home',
    title: 'Sign in and open Home',
    caption: 'Log in as admin and land on the overview',
    steps: [
      { action: 'goto', path: '/login', readySelector: '[data-testid="login-type-admin"], [data-testid="login-submit"]' },
      { action: 'wait', ms: 900 },
      { action: 'shot', id: 'demo-login-home-01-login', title: 'Login' },
      { action: 'login' },
      { action: 'shot', id: 'demo-login-home-02-home', title: 'Home' },
    ],
  },
  {
    id: 'demo-profiles',
    title: 'Browse profiles',
    caption: 'Open the profile list, search, then open a named customer profile',
    steps: [
      { action: 'goto', path: '/profiles', readySelector: 'text=Amelia Hart' },
      { action: 'wait', ms: 800 },
      { action: 'shot', id: 'demo-profiles-01-list', title: 'Profile list' },
      { action: 'goto', path: '/profiles/demo-sofia.rossi', readySelector: 'text=Sofia Rossi' },
      { action: 'wait', ms: 1000 },
      { action: 'shot', id: 'demo-profiles-02-detail', title: 'Profile detail' },
    ],
  },
  {
    id: 'demo-segments-rules',
    title: 'Segments and rules',
    caption: 'Review audience segments, then open the rules list',
    steps: [
      { action: 'goto', path: '/segments', readySelector: 'text=Engaged buyers' },
      { action: 'shot', id: 'demo-segments-01', title: 'Segments' },
      { action: 'goto', path: '/rules', readySelector: 'text=Evaluate segments' },
      { action: 'shot', id: 'demo-rules-01', title: 'Rules' },
    ],
  },
  {
    id: 'demo-users-settings',
    title: 'Users and settings',
    caption: 'Open the operator directory, then workspace settings',
    steps: [
      { action: 'goto', path: '/users', readySelector: 'text=Directory' },
      { action: 'shot', id: 'demo-users-01', title: 'Users' },
      { action: 'goto', path: '/settings', readySelector: 'text=Appearance' },
      { action: 'shot', id: 'demo-settings-01', title: 'Settings' },
    ],
  },
];
