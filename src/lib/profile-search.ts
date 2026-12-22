export interface ProfileSearchCondition {
  field: string;
  operator: string;
  value: string;
}

const OPERATOR_MAP: Record<string, string> = {
  equals: 'equals',
  contains: 'contains',
  startsWith: 'startsWith',
  endsWith: 'endsWith',
  greaterThan: 'greaterThan',
  lessThan: 'lessThan',
};

function propertyName(field: string): string {
  if (field === 'itemId' || field.startsWith('properties.') || field.startsWith('systemProperties.')) {
    return field;
  }
  return `properties.${field}`;
}

export function buildProfileSearchCondition(conditions: ProfileSearchCondition[]): Record<string, unknown> {
  const usable = conditions.filter((condition) => condition.field && condition.value);
  if (usable.length === 0) {
    return { type: 'matchAllCondition' };
  }

  const subConditions = usable.map((condition) => ({
    type: 'profilePropertyCondition',
    parameterValues: {
      propertyName: propertyName(condition.field),
      comparisonOperator: OPERATOR_MAP[condition.operator] ?? 'equals',
      propertyValue: condition.value,
    },
  }));

  if (subConditions.length === 1) {
    return subConditions[0];
  }

  return {
    type: 'booleanCondition',
    parameterValues: {
      operator: 'and',
      subConditions,
    },
  };
}
