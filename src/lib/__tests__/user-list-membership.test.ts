import { readProfileLists, withListMembership } from '../user-list-membership';

describe('user list membership', () => {
  it('reads lists from system properties', () => {
    expect(readProfileLists({ lists: ['vip', 1, ''] })).toEqual(['vip']);
    expect(readProfileLists(undefined)).toEqual([]);
  });

  it('adds and removes a list id', () => {
    expect(withListMembership(['vip'], 'beta', true)).toEqual(['vip', 'beta']);
    expect(withListMembership(['vip', 'beta'], 'vip', false)).toEqual(['beta']);
  });
});
