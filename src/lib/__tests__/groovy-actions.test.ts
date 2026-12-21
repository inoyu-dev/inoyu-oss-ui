import { mapGroovyActionList, mapGroovyFallbackActions } from '../groovy-actions';

describe('mapGroovyActionList', () => {
  it('maps metadata payloads from the Groovy REST list', () => {
    expect(
      mapGroovyActionList([{ id: 'hello', name: 'Hello', script: 'return true' }])
    ).toEqual([
      {
        id: 'hello',
        name: 'Hello',
        version: undefined,
        scope: undefined,
        deployed: true,
        script: 'return true',
      },
    ]);
  });
});

describe('mapGroovyFallbackActions', () => {
  it('keeps only groovy-tagged action types', () => {
    expect(
      mapGroovyFallbackActions([
        { id: 'setPropertyAction', name: 'Set property', tags: ['profile'] },
        { metadata: { id: 'greet', name: 'Greet', tags: ['groovy'] } },
      ])
    ).toEqual([{ id: 'greet', name: 'Greet', deployed: true }]);
  });

  it('treats untagged action types as Groovy fallbacks', () => {
    expect(
      mapGroovyFallbackActions([
        { id: 'setPropertyAction', name: 'Set property', tags: [], systemTags: ['profileTags'] },
        { id: 'verifyGroovyUi', name: 'Verify Groovy UI', tags: [], systemTags: [] },
      ])
    ).toEqual([{ id: 'verifyGroovyUi', name: 'Verify Groovy UI', deployed: true }]);
  });
});
