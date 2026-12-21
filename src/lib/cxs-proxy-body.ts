import type { NextApiRequest } from 'next';

export async function readRawBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function hasParsedBody(body: unknown): boolean {
  if (body === undefined || body === null || body === '') {
    return false;
  }
  if (Buffer.isBuffer(body)) {
    return body.length > 0;
  }
  if (typeof body === 'string') {
    return body.length > 0;
  }
  return true;
}

function normalizeParsedBody(body: unknown): unknown {
  if (Buffer.isBuffer(body)) {
    return JSON.parse(body.toString('utf8'));
  }
  if (typeof body === 'string') {
    return JSON.parse(body);
  }
  return body;
}

/**
 * Read a CXS proxy payload whether Next left the raw stream (`bodyParser: false`)
 * or already parsed JSON into `req.body` (re-exported routes that drop page config).
 */
export async function readCxsProxyBody(
  req: NextApiRequest,
  contentType: string
): Promise<unknown> {
  if (contentType.includes('multipart/form-data')) {
    const rawBody = await readRawBody(req);
    return rawBody.length > 0 ? rawBody : undefined;
  }

  if (hasParsedBody(req.body)) {
    return normalizeParsedBody(req.body);
  }

  const rawBody = await readRawBody(req);
  if (rawBody.length === 0) {
    return undefined;
  }
  return JSON.parse(rawBody.toString('utf8'));
}
