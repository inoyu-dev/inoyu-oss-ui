# Inoyu OSS UI

Open-source web interface for [Apache Unomi](https://unomi.apache.org/) — the open-source Customer Data Platform. Powered by Apache Unomi.

## Features

- **Profile Management** — Browse, search, and inspect customer profiles
- **Segment Builder** — Visual and JSON condition builder for audience segmentation
- **Rule Builder** — Automation rules with conditions and actions
- **Goals & Campaigns** — Conversion tracking and campaign management
- **Scoring** — Lead scoring with configurable scoring plans
- **Property Types** — Manage profile/session/event property definitions
- **JSON Schemas** — Event validation schema management
- **Condition & Action Types** — Browse available Unomi condition and action types
- **Groovy Actions** — Custom Groovy action management (on-premise)
- **Monaco JSON Editor** — Syntax highlighting, validation, autocompletion for Unomi JSON
- **Plugin System** — Extend with custom plugins (components, pages, services, navigation)

## Quick Start

```bash
# Install dependencies
npm install

# Configure Unomi connection
cp .env.example .env.local
# Edit .env.local with your Unomi server URL

# Start development server
npm run dev
```

The app runs at [http://localhost:3131](http://localhost:3131).

## Docker first run

```bash
docker compose -f docker-compose.stack.yml up --build
```

Open [http://localhost:3132](http://localhost:3132). The container prints a one-time System Admin password. Finish `/setup` to change that password and create the first tenant. Then open `/users` to add teammates. Host-run `npm run dev` remains the developer path.

## Configuration

Defaults live in `src/config/env-defaults.ts` (`.env.example` documents the same values, mostly commented).

| Variable | Default | Description |
|----------|---------|-------------|
| `UNOMI_URL` / `NEXT_PUBLIC_UNOMI_URL` | `http://localhost:8181` | Unomi server URL |
| `UNOMI_VERSION` | `4.0` | Tenant UI requires `4.0+` (`3` / `3.0` = no tenant UI) |
| `UNOMI_USER` / `UNOMI_PASSWORD` | `karaf` / `karaf` | Unomi system credentials |
| `UNOMI_TENANT_ID` | — | Optional; omit for on-prem tenant admin bootstrap |
| `JWT_SECRET` | — | Required for sessions (no default) |
| `DEPLOYMENT_TYPE` | `on-premise` | `on-premise` (managed tenants) or `multi-tenant` (SaaS / JWT) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@inoyu.local` / `admin` | System admin login |
| `PORT` / `NEXT_PUBLIC_BASE_URL` | `3131` / `http://localhost:3131` | App listen URL |

### Tenant modes (Unomi × deployment)

| | SaaS (`multi-tenant`) | On-premise |
|--|----------------------|------------|
| **Unomi &lt; 4.0** | No tenant UI | No tenant UI |
| **Unomi >= 4.0** | Tenant from JWT only; no tenant UI | Create/switch tenants in UI + sidebar |

## Plugin System

Inoyu OSS UI supports a plugin architecture for extending functionality:

```typescript
import type { Plugin } from '@/plugins/types';

const myPlugin: Plugin = {
  id: 'my-plugin',
  name: 'My Plugin',
  version: '1.0.0',
  priority: 10,
  extensions: {
    pages: {
      '/my-page': MyPageComponent,
    },
    components: {
      'conditions/ConditionBuilder': MyConditionBuilder,
    },
  },
};
```

See [Plugin Builder Guide](docs/specs/PLUGIN_BUILDER_GUIDE.md) for details.

## License

Apache License 2.0 — see [LICENSE](LICENSE) for details.

## Trademarks

Apache&reg;, Apache Unomi, Unomi, and the Unomi logo are either registered trademarks or trademarks of the [Apache Software Foundation](https://www.apache.org/) in the United States and/or other countries. No endorsement by The Apache Software Foundation is implied by the use of these marks.
