import { Injectable, signal } from '@angular/core';
import type { Action, Reason } from '@game/act';
import type { Phone } from '@game/phone';
import { entriesIn, type EntryView, type View } from '@game/view';
import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import { AlbumCache } from './album-cache';
import { Api, NoEntry, NotAllowed, NotIn, type Ready, type Size, type Slip } from './api';
import { config } from './config';
import { insist, NoSignal, reach, within } from './reach';
import { sendInPieces } from './tus';

const BUCKET = 'media';
/** Where the library keeps the session in the phone. */
const PASS = 'ostraka';
/** The store takes three kinds of file, and a phone may call them by another name. */
const KINDS: Record<string, string> = {
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};
/** Files smaller than this go in one go. */
const SMALL = 2 * 1024 * 1024;
/** A little less than what a signed address lasts. */
const FRESH = 50 * 60_000;
const SOON = 25_000;
const LATER = 120_000;

interface Reply {
  view?: View;
  refused?: Reason;
  problem?: string;
  media?: Record<string, string>;
  tickets?: { path: string; ticket: string }[];
  code?: string;
  until?: number;
  link?: string;
  pass?: string;
}

interface Wanted {
  id: string;
  size: Size;
  resolve: (address: string) => void;
  reject: (error: unknown) => void;
}

/** The game that the four share. Everything goes through one function: the phone never touches the tables. */
@Injectable()
export class SupabaseApi extends Api {
  readonly isIn = signal<boolean | null>(hasPass());

  private readonly supabase = createClient(config.url, config.key, {
    auth: { storageKey: PASS, detectSessionInUrl: false },
    global: { fetch: insist },
  });
  private readonly pictures = new AlbumCache();
  private readonly signed = new Map<string, { address: string; at: number }>();
  /** Files that have been started, to go on with them after a cut. */
  private readonly started = new Map<string, { at: string; ticket: string }>();
  private wanted: Wanted[] = [];
  private channel: RealtimeChannel | null = null;
  private listener: (() => void) | null = null;

  constructor() {
    super();
    this.supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') this.isIn.set(false);
    });
  }

  view(): Promise<View> {
    return this.look({ do: 'view' });
  }

  act(action: Action): Promise<View> {
    return this.look(action);
  }

  setClock(day: number, time: string): Promise<View> {
    return this.look({ do: 'clock', day, time });
  }

  restart(): Promise<View> {
    return this.look({ do: 'restart' });
  }

  begin(): Promise<View> {
    return this.look({ do: 'begin' });
  }

  async media({ id, media }: Pick<EntryView, 'id' | 'media'>, size: Size): Promise<string> {
    // A video is played from where it is, because it can be large and it is seen in pieces.
    if (media === 'video' && size === 'full') return this.sign(id, size);
    const kept = await this.pictures.get(id, size);
    if (kept) return kept;
    const response = await reach(await this.sign(id, size));
    if (!response.ok) throw new Error(`The store said ${response.status}.`);
    return this.pictures.put(id, size, await response.blob());
  }

  async upload(ready: Ready, progress: (part: number) => void): Promise<void> {
    const { tickets } = await this.ask({ do: 'upload', id: ready.id, ext: ready.ext });
    const [full, thumb] = tickets ?? [];
    if (!full || !thumb) throw new Error('There is no leave to send it.');
    await this.send(thumb, ready.thumb);
    const file = ready.file.slice(0, ready.file.size, KINDS[ready.ext]);
    if (file.size <= SMALL) {
      progress(0.3);
      await this.send(full, file);
      progress(1);
      return;
    }
    const before = this.started.get(ready.id);
    const store = `${config.url.replace('.supabase.', '.storage.supabase.')}/storage/v1`;
    // What was started with one ticket can only be finished with the same.
    const ticket = before?.ticket ?? full.ticket;
    await sendInPieces(
      store,
      config.key,
      { bucket: BUCKET, path: full.path, ticket },
      file,
      before?.at ?? null,
      (at) => this.started.set(ready.id, { at, ticket }),
      progress,
    ).catch((error: unknown) => {
      if (before) this.started.delete(ready.id);
      throw error;
    });
    this.started.delete(ready.id);
  }

  changes(changed: () => void): () => void {
    this.listener = changed;
    const wake = () => {
      if (document.visibilityState === 'visible') changed();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    let last = Date.now();
    const timer = setInterval(() => {
      // The live notices are enough, but if they fail this keeps the four together.
      const patience = this.channel?.state === 'joined' ? LATER : SOON;
      if (document.visibilityState !== 'visible' || Date.now() - last < patience) return;
      last = Date.now();
      changed();
    }, 5_000);
    return () => {
      this.listener = null;
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      clearInterval(timer);
    };
  }

  async enter(secret: string): Promise<void> {
    const { pass, problem } = await this.ask({ do: 'enter', secret }, false);
    if (!pass) throw new NoEntry(problem === 'too_many' ? 'too_many' : 'no_link');
    const { error } = await this.supabase.auth.verifyOtp({ token_hash: pass, type: 'email' });
    if (error) throw error;
    this.isIn.set(true);
  }

  async code(): Promise<{ code: string; until: number }> {
    const { code = '', until = 0 } = await this.ask({ do: 'code' });
    return { code, until };
  }

  async invite(player: string): Promise<string> {
    return (await this.ask({ do: 'invite', player })).link ?? '';
  }

  async hear(phone: Phone): Promise<void> {
    await this.ask({ do: 'bell', phone });
  }

  async quiet(address: string): Promise<void> {
    await this.ask({ do: 'quiet', address });
  }

  async slip(slip: Slip): Promise<void> {
    await this.ask({ do: 'slip', slip });
  }

  /** It is opened outside of the app, where nobody knows who is asking. */
  calendar(note: string): string {
    return `${config.url}/functions/v1/game?note=${note}`;
  }

  async leave(): Promise<void> {
    await this.ask({ do: 'leave' });
    await this.pictures.clear();
    await this.supabase.auth.signOut({ scope: 'local' });
    this.isIn.set(false);
  }

  private async look(body: object): Promise<View> {
    const { view } = await this.ask(body);
    if (!view) throw new Error('There is no view.');
    void this.pictures.only(entriesIn(view));
    void this.listen(view.channel);
    return view;
  }

  private async ask(body: object, needsSession = true): Promise<Reply> {
    const headers: Record<string, string> = {
      apikey: config.key,
      'Content-Type': 'application/json',
    };
    if (needsSession) headers['Authorization'] = `Bearer ${await this.pass()}`;
    const response = await reach(`${config.url}/functions/v1/game`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const reply = (await response.json()) as Reply;
    if (reply.refused) throw new NotAllowed(reply.refused);
    if (needsSession && response.status === 403) this.isOut();
    // A pass that is not recognised is changed for another one, for the next time.
    if (needsSession && response.status === 401) void this.supabase.auth.refreshSession();
    if (needsSession && !response.ok) throw new Error(`The server said ${response.status}.`);
    return reply;
  }

  /** What says who this is. It lasts for an hour, and to change it for another there has to be a network. */
  private async pass(): Promise<string> {
    const limit = navigator.onLine ? 12_000 : 1_500;
    const { data } = await within(limit, this.supabase.auth.getSession());
    if (data.session) return data.session.access_token;
    // Not being able to change it is not the same as not having it.
    if (hasPass()) throw new NoSignal();
    return this.isOut();
  }

  private isOut(): never {
    this.isIn.set(false);
    throw new NotIn();
  }

  private async send(
    { path, ticket }: { path: string; ticket: string },
    file: Blob,
  ): Promise<void> {
    const { error } = await this.supabase.storage
      .from(BUCKET)
      .uploadToSignedUrl(path, ticket, file, { contentType: file.type, cacheControl: '300' });
    // The library says in this way that nobody has answered.
    if (error) throw 'originalError' in error ? new NoSignal() : error;
  }

  /** Asks for the address of a file. The ones that are asked for at the same time travel together. */
  private sign(id: string, size: Size): Promise<string> {
    const known = this.signed.get(`${id}/${size}`);
    if (known && Date.now() - known.at < FRESH) return Promise.resolve(known.address);
    return new Promise((resolve, reject) => {
      this.wanted.push({ id, size, resolve, reject });
      if (this.wanted.length === 1) setTimeout(() => void this.signAll(), 15);
    });
  }

  private async signAll(): Promise<void> {
    const wanted = this.wanted;
    this.wanted = [];
    try {
      const entries = wanted.map(({ id, size }) => ({ id, size }));
      const { media = {} } = await this.ask({ do: 'media', entries });
      for (const { id, size, resolve, reject } of wanted) {
        const address = media[`${id}/${size}`];
        if (!address) {
          reject(new Error('This file cannot be seen.'));
          continue;
        }
        this.signed.set(`${id}/${size}`, { address, at: Date.now() });
        resolve(address);
      }
    } catch (error) {
      for (const { reject } of wanted) reject(error);
    }
  }

  private async listen(topic: string | undefined): Promise<void> {
    if (!topic || this.channel) return;
    this.channel = this.supabase.channel(topic, { config: { private: true } });
    this.channel.on('broadcast', { event: 'changed' }, () => this.listener?.());
    await this.supabase.realtime.setAuth();
    this.channel.subscribe();
  }
}

/** Whether there is a session in this phone, even if its hour is over. */
function hasPass(): boolean {
  try {
    return localStorage.getItem(PASS) !== null;
  } catch {
    return false;
  }
}
