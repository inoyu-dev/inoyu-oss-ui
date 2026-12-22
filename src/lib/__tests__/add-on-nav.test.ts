import { addOnItemVisible, navNeedsAddOnCheck } from '@/lib/add-on-nav';

describe('addOnItemVisible', () => {
  it('always shows an item that does not name an add-on', () => {
    expect(addOnItemVisible({ status: 'gated', addOns: {} }, undefined)).toBe(true);
    expect(addOnItemVisible({ status: 'error' })).toBe(true);
  });

  it('hides a paid item while the check is loading or failed', () => {
    expect(addOnItemVisible({ status: 'loading' }, 'heatmaps')).toBe(false);
    expect(addOnItemVisible({ status: 'error' }, 'sessionReplay')).toBe(false);
  });

  it('shows a paid item when the check is not in force', () => {
    expect(addOnItemVisible({ status: 'open' }, 'heatmaps')).toBe(true);
  });

  it('shows only the add-ons that are active', () => {
    const state = { status: 'gated' as const, addOns: { heatmaps: true, sessionReplay: false } };
    expect(addOnItemVisible(state, 'heatmaps')).toBe(true);
    expect(addOnItemVisible(state, 'sessionReplay')).toBe(false);
  });
});

describe('navNeedsAddOnCheck', () => {
  it('is true only when an item names an add-on', () => {
    expect(navNeedsAddOnCheck([{ addOn: 'heatmaps' }, {}])).toBe(true);
    expect(navNeedsAddOnCheck([{}, { addOn: '' }])).toBe(false);
  });
});
