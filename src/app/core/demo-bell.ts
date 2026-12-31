import { Injectable, signal } from '@angular/core';
import type { BellState } from './bell';

/** A page without a server has nobody to tell it anything. This one only pretends, to see how it looks. */
@Injectable()
export class DemoBell {
  readonly state = signal<BellState>('off');

  start(): Promise<void> {
    this.state.set('on');
    return Promise.resolve();
  }

  stop(): Promise<void> {
    this.state.set('off');
    return Promise.resolve();
  }
}
