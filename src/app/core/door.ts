import { inject, Injectable } from '@angular/core';
import { Api } from './api';

/** Coming in, coming in from another phone, letting somebody in and leaving for good. */
@Injectable({ providedIn: 'root' })
export class Door {
  private readonly api = inject(Api);
  readonly isIn = this.api.isIn;

  /** With a personal link or with the code of another phone. */
  enter(secret: string): Promise<void> {
    return this.api.enter(secret);
  }

  code(): Promise<{ code: string; until: number }> {
    return this.api.code();
  }

  /** The whole address that has to be sent to somebody. */
  async linkFor(player: string): Promise<string> {
    const secret = await this.api.invite(player);
    return `${location.origin}${location.pathname}#/entrar/${secret}`;
  }

  leave(): Promise<void> {
    return this.api.leave();
  }
}
