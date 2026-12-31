import { computed, Injectable, signal } from '@angular/core';
import { act, Refused, type Action } from '@game/act';
import { eventFile, type Memo } from '@game/calendar';
import { instant } from '@game/clock';
import { audienceOf, entryIn, phaseOf, schedule, slotsOf, votersOf } from '@game/plan';
import { settle } from '@game/settle';
import { emptyState, type State } from '@game/state';
import { lettersIn, view, type View } from '@game/view';
import { strokesOf, toPath } from '../draw/letters';
import { Api, NotAllowed, type Ready, type Size } from './api';
import { demoContent, demoPictures, demoTitles, demoVideos } from './demo-content';

/** The whole game inside the page, with the same rules as the server. The other players are played by it. */
@Injectable()
export class DemoApi extends Api {
  readonly isIn = signal(true);
  readonly content = demoContent;
  readonly player = signal(this.content.players[0].key);
  /** How far this clock is from the one of the wall. It runs as any other. */
  private readonly ahead = signal(this.at(1, '18:00') - Date.now());
  readonly day = computed(() => {
    const now = Date.now() + this.ahead();
    return this.content.stages.reduce(
      (last, stage) =>
        instant(this.content.zone, stage.date, stage.opens) <= now ? stage.n : last,
      1,
    );
  });

  private state: State = emptyState();
  private readonly files = new Map<string, { thumb: string; full: string }>();
  private readonly listeners = new Set<() => void>();
  private made = 0;

  view(): Promise<View> {
    this.state = settle(this.content, this.state, this.now(), Math.random);
    const seen = view(this.content, this.state, this.player(), this.now());
    for (const { slot, memo } of lettersIn(seen, this.content.zone))
      slot.note = JSON.stringify(memo);
    return Promise.resolve(seen);
  }

  async act(action: Action): Promise<View> {
    try {
      this.do(this.player(), action);
    } catch (error) {
      if (error instanceof Refused) throw new NotAllowed(error.code);
      throw error;
    }
    return this.view();
  }

  media({ id }: { id: string }, size: Size): Promise<string> {
    const own = this.files.get(id);
    if (own) return Promise.resolve(own[size]);
    const entry = this.state.entries[id];
    // The pictures to copy are known by their own name.
    const slot = entry?.slot ?? id;
    const known = entry?.media === 'video' && size === 'full' ? demoVideos : demoPictures;
    // One for each person, or one for all of them.
    const shared = slot.split('/').slice(0, 2).join('/');
    return Promise.resolve(known[slot] ?? known[shared] ?? placeholder(slot));
  }

  upload(ready: Ready, progress: (part: number) => void): Promise<void> {
    progress(1);
    this.files.set(ready.id, {
      thumb: URL.createObjectURL(ready.thumb),
      full: URL.createObjectURL(ready.file),
    });
    return Promise.resolve();
  }

  changes(changed: () => void): () => void {
    this.listeners.add(changed);
    return () => this.listeners.delete(changed);
  }

  /** Looks at the game from another phone. */
  become(player: string): void {
    this.player.set(player);
    this.tell();
  }

  /** Goes to a day, leaving the ones before it played and voted. */
  go(day: number, time = '18:00'): void {
    for (const stage of this.content.stages.filter((one) => one.n < day)) this.finish(stage.n);
    this.setNow(this.at(day, time));
    this.tell();
  }

  /** The next morning, with whatever was left without voting. */
  tomorrow(): void {
    this.setNow(this.at(Math.min(this.day() + 1, this.content.stages.length), '09:00'));
    this.tell();
  }

  /** The other players deliver what they still owe today. */
  others(): void {
    this.deliver(this.day(), (player) => player !== this.player());
    this.tell();
  }

  /** Everybody delivers and the vote opens. */
  toVote(): void {
    const day = this.day();
    this.deliver(day, () => true);
    this.setNow(Math.max(this.now(), this.at(day, '23:00')));
    this.tell();
  }

  /** The others vote too, so there is a result. */
  toResult(): void {
    this.toVote();
    this.vote(this.day(), () => true);
    this.tell();
  }

  /** The last thing of the last day, with everything before it already played. */
  end(): void {
    const last = this.content.stages[this.content.stages.length - 1].n;
    this.go(last);
    this.finish(last);
    this.tell();
  }

  restart(): Promise<View> {
    this.state = emptyState();
    this.files.clear();
    this.setNow(this.at(1, '18:00'));
    this.tell();
    return this.view();
  }

  begin(): Promise<View> {
    return this.restart();
  }

  setClock(day: number, time: string): Promise<View> {
    this.setNow(this.at(day, time));
    return this.view();
  }

  // There is nobody to let in: the whole demo is on this side.
  enter(): Promise<void> {
    this.isIn.set(true);
    return Promise.resolve();
  }

  code(): Promise<{ code: string; until: number }> {
    return Promise.resolve({ code: '00000000', until: Date.now() + 600_000 });
  }

  /** It takes a moment, as with a server. */
  async invite(): Promise<string> {
    await new Promise((resolve) => setTimeout(resolve, 60));
    return 'demo';
  }

  hear(): Promise<void> {
    return Promise.resolve();
  }

  quiet(): Promise<void> {
    return Promise.resolve();
  }

  slip(): Promise<void> {
    return Promise.resolve();
  }

  calendar(note: string): string {
    const text = eventFile(JSON.parse(note) as Memo, Date.now());
    return URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  }

  leave(): Promise<void> {
    this.do(this.player(), { do: 'leave' });
    this.tell();
    return Promise.resolve();
  }

  private at(day: number, time: string) {
    const stage = this.content.stages.find((one) => one.n === day) ?? this.content.stages[0];
    return instant(this.content.zone, stage.date, time);
  }

  now(): number {
    return Date.now() + this.ahead();
  }

  private setNow(at: number) {
    this.ahead.set(at - Date.now());
  }

  private tell() {
    for (const listener of this.listeners) listener();
  }

  private do(player: string, action: Action) {
    const before = settle(this.content, this.state, this.now(), Math.random);
    this.state = act(this.content, before, player, action, this.now());
  }

  /** The same as doing it, but what the rules refuse is left undone. */
  private attempt(player: string, action: Action) {
    try {
      this.do(player, action);
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
    }
  }

  private finish(day: number) {
    this.setNow(this.at(day, '20:00'));
    this.deliver(day, () => true);
    this.setNow(this.at(day, '23:30'));
    this.vote(day, () => true);
  }

  private deliver(day: number, plays: (player: string) => boolean) {
    this.state = settle(this.content, this.state, this.now(), Math.random);
    for (const { def, stage } of schedule(this.content, this.state)) {
      if (stage !== day || def.sealed) continue;
      const audience = audienceOf(this.content, def).filter(plays);
      for (const slot of slotsOf(this.content, def)) {
        const by = slot.owner ?? audience[this.made % Math.max(1, audience.length)];
        if (!by || !plays(by) || entryIn(this.state, slot.id)) continue;
        this.made++;
        const entry = {
          id: `demo-${crypto.randomUUID()}`,
          media: slot.media,
          ext: slot.media === 'photo' ? 'jpg' : 'mp4',
          // Somebody writes something under one of every two.
          title: this.made % 2 ? demoTitles[this.made % demoTitles.length] : undefined,
        };
        this.attempt(by, { do: 'deliver', slot: slot.id, entry });
      }
      if (def.pointing) {
        audience.forEach((player, i) => {
          for (let item = 0; item <= i % 3; item++)
            this.attempt(player, { do: 'tick', challenge: def.key, item, on: true });
        });
        if (audience.length > 1)
          this.attempt(audience[0], { do: 'point', challenge: def.key, who: audience[1] });
      }
      if (def.scores) {
        const entry = Object.values(this.state.entries).find((one) => one.challenge === def.key);
        const judges = this.content.players
          .map((one) => one.key)
          .filter((one) => !audienceOf(this.content, def).includes(one) && plays(one));
        for (const judge of judges)
          if (entry)
            this.attempt(judge, { do: 'score', entry: entry.id, value: 5 + (this.made++ % 5) });
      }
    }
  }

  private vote(day: number, plays: (player: string) => boolean) {
    for (const run of schedule(this.content, this.state)) {
      const { def } = run;
      if (
        run.stage !== day ||
        !def.vote ||
        phaseOf(this.content, this.state, run, this.now()) !== 'voting'
      )
        continue;
      const { vote } = def;
      for (const player of votersOf(this.content, this.state, def).filter(plays)) {
        if (vote.on === 'form') {
          const facts = this.state.facts[def.key] ?? {};
          const choice = Object.fromEntries(
            vote.questions.map((one) => [one.key, one.map?.[facts[one.fact]] ?? facts[one.fact]]),
          );
          this.attempt(player, { do: 'vote', challenge: def.key, choice });
          continue;
        }
        const others = audienceOf(this.content, def).filter((one) => one !== player);
        const chosen = others[this.made++ % others.length];
        const entry = Object.values(this.state.entries).find(
          (one) => one.challenge === def.key && one.by === chosen,
        );
        this.attempt(player, {
          do: 'vote',
          challenge: def.key,
          choice: vote.on === 'players' ? chosen : (entry?.id ?? ''),
        });
      }
    }
  }
}

/** A picture made on the spot, with the first letter of its slot. */
function placeholder(slot: string): string {
  const letter = (slot.split('/').at(-1) ?? '?')[0];
  const { lines, width } = strokesOf(letter);
  const paths = lines.map((line) => `<path d="${toPath(line, -width / 2, -5)}"/>`).join('');
  const hue = [...slot].reduce((sum, char) => sum + char.charCodeAt(0) * 7, 0) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="480" height="360"><rect width="160" height="120" fill="hsl(${hue} 45% 62%)"/><circle cx="80" cy="60" r="44" fill="hsl(${hue} 50% 44%)"/><g transform="translate(80 60) scale(5)" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round">${paths}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
