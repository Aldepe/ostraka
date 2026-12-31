/** What this phone remembers between one time and the next. Without a store, it just does not remember. */
export function keep(name: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // It is only asked for again the next time.
  }
}

export function kept(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
}

export function keptList(name: string): string[] {
  const list = kept(name);
  return Array.isArray(list) ? list.filter((one) => typeof one === 'string') : [];
}
