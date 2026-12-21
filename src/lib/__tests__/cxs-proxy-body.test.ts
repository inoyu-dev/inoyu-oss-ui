import { Readable } from 'stream';
import type { NextApiRequest } from 'next';
import { readCxsProxyBody } from '@/lib/cxs-proxy-body';

function requestWithBody(body: unknown, raw?: string): NextApiRequest {
  const stream = Readable.from(raw ? [Buffer.from(raw)] : []);
  return Object.assign(stream, { body }) as unknown as NextApiRequest;
}

describe('readCxsProxyBody', () => {
  it('uses parsed JSON when Next already populated req.body', async () => {
    const payload = { condition: { type: 'matchAllCondition' }, limit: 5 };
    await expect(
      readCxsProxyBody(requestWithBody(payload), 'application/json')
    ).resolves.toEqual(payload);
  });

  it('reads the raw stream when bodyParser is disabled', async () => {
    const payload = { offset: 0, limit: 10 };
    await expect(
      readCxsProxyBody(requestWithBody(undefined, JSON.stringify(payload)), 'application/json')
    ).resolves.toEqual(payload);
  });

  it('keeps multipart uploads as a raw buffer', async () => {
    const raw = '------boundary\r\ncontent\r\n------boundary--';
    const result = await readCxsProxyBody(
      requestWithBody(undefined, raw),
      'multipart/form-data; boundary=----boundary'
    );
    expect(Buffer.isBuffer(result)).toBe(true);
    expect((result as Buffer).toString('utf8')).toBe(raw);
  });
});
