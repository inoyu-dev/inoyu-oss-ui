/** Humanize camelCase Unomi type and schema identifiers for list titles. */
export function humanizeIdentifier(name: string): string {
  if (!name) {
    return name;
  }
  if (name.includes(' ')) {
    return name;
  }
  return name
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (char) => char.toUpperCase());
}

/**
 * Turn Unomi action/condition IDs into titles.
 * Keep the Action/Condition suffix when stripping it would leave a single word
 * (`Boolean Condition`, `Nested Condition`). Drop it for multi-word names
 * (`Send Event`, `Event Type`).
 */
export function displayTypeName(name: string): string {
  if (!name || name.includes(' ')) {
    return name;
  }
  const human = humanizeIdentifier(name);
  const stripped = human.replace(/ (Action|Condition)$/i, '');
  if (stripped !== human && !stripped.includes(' ')) {
    return human;
  }
  return stripped;
}
