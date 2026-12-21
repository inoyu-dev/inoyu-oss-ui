import { isPresentStatus } from '../unomi-plugin-registry';

describe('isPresentStatus', () => {
  it('treats a missing route as absent', () => {
    expect(isPresentStatus(404)).toBe(false);
  });

  it('treats method-not-allowed as present because the path exists', () => {
    expect(isPresentStatus(405)).toBe(true);
  });

  it('treats success and auth challenges as present', () => {
    expect(isPresentStatus(200)).toBe(true);
    expect(isPresentStatus(401)).toBe(true);
  });
});
