import { MARK, reach } from './reach';

/** The size of each piece. The store asks for exactly this one. */
export const PIECE = 6 * 1024 * 1024;

export interface Leave {
  bucket: string;
  path: string;
  /** What the server gave to write this file and no other. */
  ticket: string;
}

/**
 * Sends a file in pieces, so that a cut only costs the last one. `at` is the address of a file that was
 * already started, and `started` is called with it to be able to go on later.
 */
export async function sendInPieces(
  store: string,
  key: string,
  { bucket, path, ticket }: Leave,
  file: Blob,
  at: string | null,
  started: (address: string) => void,
  progress: (part: number) => void,
): Promise<void> {
  const base = `${store}/upload/resumable/sign`;
  const headers = {
    'Tus-Resumable': '1.0.0',
    // In the address the store would take it for a part of the name of the file.
    [MARK]: '1',
    'x-signature': ticket,
    'x-upsert': 'true',
    apikey: key,
  };

  let offset = at ? await reached(at, headers) : null;
  if (offset === null) {
    const data = {
      bucketName: bucket,
      objectName: path,
      contentType: file.type,
      cacheControl: '300',
    };
    const response = await reach(base, {
      method: 'POST',
      headers: {
        ...headers,
        'Upload-Length': String(file.size),
        'Upload-Metadata': metadata(data),
      },
    });
    const location = response.headers.get('Location');
    if (!response.ok || !location) throw new Error(`The store said ${response.status}.`);
    at = new URL(location, base).href;
    started(at);
    offset = 0;
  }
  while (offset < file.size) {
    progress(offset / file.size);
    const response = await reach(at ?? base, {
      method: 'PATCH',
      headers: {
        ...headers,
        'Upload-Offset': String(offset),
        'Content-Type': 'application/offset+octet-stream',
      },
      body: file.slice(offset, offset + PIECE),
    });
    const next = Number(response.headers.get('Upload-Offset'));
    if (!response.ok || !(next > offset)) throw new Error(`The store said ${response.status}.`);
    offset = next;
  }
  progress(1);
}

/** How much of a file has arrived, or null when it has to start again. */
async function reached(at: string, headers: Record<string, string>): Promise<number | null> {
  const response = await reach(at, { method: 'HEAD', headers });
  const offset = response.headers.get('Upload-Offset');
  return response.ok && offset !== null ? Number(offset) : null;
}

const metadata = (data: Record<string, string>) =>
  Object.entries(data)
    .map(([name, value]) => `${name} ${btoa(value)}`)
    .join(',');
