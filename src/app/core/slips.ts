import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { Api, NotAllowed, NotIn } from './api';
import { NoSignal } from './reach';

const KEPT = 'slips';
/** What is said in one go of the app. After so many, the rest are not going to tell anything new. */
const MOST = 20;
const LONGEST = 1800;

/** What breaks in this phone, so that whoever looks after the app can know about it. */
@Injectable({ providedIn: 'root' })
export class Slips {
  private readonly api = inject(Api);
  private readonly said = new Set<string>();
  private isSending = false;

  note(error: unknown, where: string): void {
    if (isExpected(error)) return;
    const what = describe(error, where);
    if (this.said.has(what) || this.said.size >= MOST) return;
    this.said.add(what);
    keep([...kept(), what].slice(-MOST));
    void this.send();
  }

  /** What has not been said yet. It waits in the phone until there is somebody to listen. */
  async send(): Promise<void> {
    if (this.isSending || !this.api.isIn()) return;
    this.isSending = true;
    try {
      for (let [what] = kept(); what; [what] = kept()) {
        await this.api.slip({ what, build: build(), phone: navigator.userAgent.slice(0, 300) });
        keep(kept().slice(1));
      }
    } catch {
      // The next time.
    } finally {
      this.isSending = false;
    }
  }
}

/** What nobody has caught. It goes on to the console as always. */
@Injectable()
export class Breaks extends ErrorHandler {
  private readonly injector = inject(Injector);

  override handleError(error: unknown): void {
    super.handleError(error);
    this.injector.get(Slips).note(error, 'page');
  }
}

/** Being without coverage is not a failure of the app, and neither is what the rules do not allow. */
function isExpected(error: unknown): boolean {
  if ([NotAllowed, NotIn, NoSignal].some((kind) => error instanceof kind)) return true;
  if (error instanceof DOMException) return ['AbortError', 'TimeoutError'].includes(error.name);
  // The library for the files says it in its own way.
  return error instanceof Error && /failed to fetch|load failed|network/i.test(error.message);
}

function describe(error: unknown, where: string): string {
  const { name, message, stack } = error instanceof Error ? error : new Error(String(error));
  // Some phones repeat the name and the message in the first line.
  const steps = (stack ?? '')
    .split('\n')
    .filter((line, i) => line.trim() && !(i === 0 && line.startsWith(name)))
    .slice(0, 5);
  const text = [`${where}: ${name}: ${message}`, ...steps].join('\n');
  // An address may be the key of something. Only the name of the file stays.
  return text
    .replace(/https?:\/\/[^\s)]*?([\w.-]*)(?:[?#][^\s):]*)?(:\d+:\d+)?(?=[\s)]|$)/g, '$1$2')
    .slice(0, LONGEST);
}

/** Which version of the app this is: the program has it in its name. */
const build = () =>
  /main-(\w+)\.js/
    .exec(document.querySelector<HTMLScriptElement>('script[src*="main"]')?.src ?? '')
    ?.at(1) ?? '';

function kept(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEPT) ?? '[]');
    return Array.isArray(list) ? list.filter((one) => typeof one === 'string') : [];
  } catch {
    return [];
  }
}

function keep(list: string[]): void {
  try {
    if (list.length === 0) localStorage.removeItem(KEPT);
    else localStorage.setItem(KEPT, JSON.stringify(list));
  } catch {
    // Without a store it is lost, and nothing else.
  }
}
