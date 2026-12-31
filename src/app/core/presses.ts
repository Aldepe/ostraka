/** Presses of the counter that are on their way: how many, and how many the server had before the first. */
export interface Presses {
  count: number;
  base: number;
}

export function oneMore(presses: Presses | null, there: number): Presses {
  return presses ? { ...presses, count: presses.count + 1 } : { count: 1, base: there };
}

/** The ones that the server does not have yet. A live notice can bring them before the answer does. */
export function missing(presses: Presses | null, there: number): number {
  if (!presses) return 0;
  return Math.max(0, Math.min(presses.count, presses.base + presses.count - there));
}
