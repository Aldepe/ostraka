/** A small store in the phone, for what has to survive without coverage. Without one it lasts as long as the page. */
export class Shelf<T extends { id: string }> {
  private readonly memory = new Map<string, T>();
  private readonly base: Promise<IDBDatabase | null>;

  constructor(private readonly name: string) {
    this.base = openBase(name);
  }

  async all(): Promise<T[]> {
    const kept = await this.run<T[]>('readonly', (store) => store.getAll() as IDBRequest<T[]>);
    return kept ?? [...this.memory.values()];
  }

  async put(thing: T): Promise<void> {
    this.memory.set(thing.id, thing);
    await this.run('readwrite', (store) => store.put(thing));
  }

  async remove(id: string): Promise<void> {
    this.memory.delete(id);
    await this.run('readwrite', (store) => store.delete(id));
  }

  private async run<R>(
    mode: IDBTransactionMode,
    ask: (store: IDBObjectStore) => IDBRequest<R>,
  ): Promise<R | null> {
    const base = await this.base;
    if (!base) return null;
    return new Promise((resolve) => {
      try {
        const request = ask(base.transaction(this.name, mode).objectStore(this.name));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
}

function openBase(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(`ostraka-${name}`, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(name, { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
