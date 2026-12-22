import { buildProfileSearchCondition } from '../profile-search';

describe('buildProfileSearchCondition', () => {
  it('returns matchAll when no usable conditions exist', () => {
    expect(buildProfileSearchCondition([])).toEqual({ type: 'matchAllCondition' });
    expect(buildProfileSearchCondition([{ field: '', operator: 'equals', value: 'x' }])).toEqual({
      type: 'matchAllCondition',
    });
  });

  it('builds a single profile property condition', () => {
    expect(
      buildProfileSearchCondition([{ field: 'email', operator: 'contains', value: 'ada' }])
    ).toEqual({
      type: 'profilePropertyCondition',
      parameterValues: {
        propertyName: 'properties.email',
        comparisonOperator: 'contains',
        propertyValue: 'ada',
      },
    });
  });

  it('searches itemId without prefixing properties', () => {
    expect(
      buildProfileSearchCondition([{ field: 'itemId', operator: 'equals', value: 'profile-1' }])
    ).toEqual({
      type: 'profilePropertyCondition',
      parameterValues: {
        propertyName: 'itemId',
        comparisonOperator: 'equals',
        propertyValue: 'profile-1',
      },
    });
  });

  it('ands multiple conditions together', () => {
    const condition = buildProfileSearchCondition([
      { field: 'email', operator: 'equals', value: 'ada@example.com' },
      { field: 'properties.city', operator: 'equals', value: 'Paris' },
    ]);
    expect(condition).toMatchObject({
      type: 'booleanCondition',
      parameterValues: { operator: 'and' },
    });
  });
});
