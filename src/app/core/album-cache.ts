import type { Size } from './api';

const NAME = 'pictures';

/**
 * The pictures that this phone has already seen, so they are not downloaded again nor lost without
 * coverage. When one is removed from the game it also goes from here.
 */
export class AlbumCache {
  private readonly addresses = new Map<string, string>();

  async get(entry: string, size: Size): Promise<string | null> {
    const known = this.addresses.get(`${entry}/${size}`);
    if (known) return known;
    const response = await (await this.cache())?.match(keyOf(entry, size));
    return response ? this.keep(entry, size, await response.blob()) : null;
  }

  async put(entry: string, size: Size, blob: Blob): Promise<string> {
    await (await this.cache())?.put(keyOf(entry, size), new Response(blob)).catch(() => undefined);
    return this.keep(entry, size, blob);
  }

  /** Forgets every picture that is not among these. */
  async only(entries: Set<string>): Promise<void> {
    for (const [key, address] of this.addresses) {
      if (entries.has(key.split('/')[0])) continue;
      URL.revokeObjectURL(address);
      this.addresses.delete(key);
    }
    const cache = await this.cache();
    for (const request of (await cache?.keys()) ?? []) {
      const entry = new URL(request.url).pathname.split('/').at(-2) ?? '';
      if (!entries.has(entry)) await cache?.delete(request);
    }
  }

  async clear(): Promise<void> {
    await this.only(new Set());
  }

  private keep(entry: string, size: Size, blob: Blob): string {
    const address = URL.createObjectURL(blob);
    this.addresses.set(`${entry}/${size}`, address);
    return address;
  }

  private cache(): Promise<Cache | null> {
    return typeof caches === 'undefined'
      ? Promise.resolve(null)
      : caches.open(NAME).catch(() => null);
  }
}

const keyOf = (entry: string, size: Size) => `/pictures/${entry}/${size}`;
