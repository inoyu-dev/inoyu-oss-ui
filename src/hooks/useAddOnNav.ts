import { useEffect, useState } from 'react';

import { type AddOnNavState } from '@/lib/add-on-nav';

interface AddOnsResponse {
  checked?: boolean;
  addOns?: Record<string, boolean>;
}

/**
 * Ask `/api/tenant/add-ons` when the nav has a paid item.
 * A 404 means this UI has no add-on route (the open-source build). The items stay visible.
 */
export function useAddOnNav(enabled: boolean): AddOnNavState {
  const [state, setState] = useState<AddOnNavState>(enabled ? { status: 'loading' } : { status: 'open' });

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'open' });
      return;
    }
    let cancelled = false;
    setState({ status: 'loading' });
    fetch('/api/tenant/add-ons', { credentials: 'same-origin' })
      .then(async (response) => {
        if (cancelled) {
          return;
        }
        if (response.status === 404) {
          setState({ status: 'open' });
          return;
        }
        if (!response.ok) {
          setState({ status: 'error' });
          return;
        }
        const body = (await response.json()) as AddOnsResponse;
        if (!body.checked) {
          setState({ status: 'open' });
          return;
        }
        setState({ status: 'gated', addOns: body.addOns ?? {} });
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return state;
}
