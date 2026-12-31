/** One clock for every drawing. What cannot be seen does not move. */
interface Beat {
  element: Element;
  run: (seconds: number) => void;
}

const beats = new Set<Beat>();
const inSight = new WeakSet<Element>();
let watcher: IntersectionObserver | undefined;
let running = false;

export const prefersStill = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function tick(time: number) {
  if (beats.size === 0) {
    running = false;
    return;
  }
  for (const beat of beats) if (inSight.has(beat.element)) beat.run(time / 1000);
  requestAnimationFrame(tick);
}

/** Calls back in each frame while the element is in sight. Returns how to stop it. */
export function onBeat(element: Element, run: (seconds: number) => void): () => void {
  run(0);
  if (prefersStill() || typeof IntersectionObserver === 'undefined') return () => undefined;
  watcher ??= new IntersectionObserver(
    (changes) => {
      for (const change of changes) {
        if (change.isIntersecting) inSight.add(change.target);
        else inSight.delete(change.target);
      }
    },
    { rootMargin: '60px' },
  );
  const beat = { element, run };
  beats.add(beat);
  watcher.observe(element);
  if (!running) {
    running = true;
    requestAnimationFrame(tick);
  }
  return () => {
    beats.delete(beat);
    watcher?.unobserve(element);
  };
}
