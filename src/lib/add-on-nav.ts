/**
 * Whether a nav item that names a paid add-on should show.
 * `open` means there is nothing to check (on-prem, or the add-on route is absent).
 * `loading` and `error` hide the item, so a paid page is not offered before the check.
 */
export type AddOnNavState =
  | { status: 'open' }
  | { status: 'loading' }
  | { status: 'gated'; addOns: Record<string, boolean> }
  | { status: 'error' };

export function addOnItemVisible(state: AddOnNavState, addOn?: string): boolean {
  if (!addOn) {
    return true;
  }
  switch (state.status) {
    case 'open':
      return true;
    case 'loading':
    case 'error':
      return false;
    case 'gated':
      return state.addOns[addOn] === true;
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

/** True when any declared item names an add-on, so the sidebar should ask. */
export function navNeedsAddOnCheck(items: ReadonlyArray<{ addOn?: string }>): boolean {
  return items.some((item) => Boolean(item.addOn));
}
