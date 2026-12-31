import { Component, computed, effect, ElementRef, input, viewChild } from '@angular/core';
import type { Scene } from '@game/scene';
import { onBeat } from '../draw/loop';
import { drawScene } from '../draw/scene';

/** Eleven drawings in each second, like something moved by hand. */
const PACE = 11;

/** A scene in movement. It says nothing that is not also written. */
@Component({
  selector: 'app-drawing',
  template: '<svg #paper aria-hidden="true"></svg>',
  styles: `
    :host {
      display: block;
    }
    svg {
      width: 100%;
      overflow: visible;
    }
  `,
})
export class Drawing {
  readonly scene = input.required<Scene>();
  private readonly paper = viewChild.required<ElementRef<SVGSVGElement>>('paper');
  /** The server sends the same scene in each answer, and it does not have to start again. */
  private readonly drawn = computed(() => this.scene(), {
    equal: (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b),
  });

  constructor() {
    effect((onCleanup) => {
      const svg = this.paper().nativeElement;
      const step = drawScene(svg, this.drawn());
      let last = -1;
      const stop = onBeat(svg, (seconds) => {
        const beat = Math.floor(seconds * PACE);
        if (beat === last) return;
        last = beat;
        step(beat / PACE);
      });
      onCleanup(stop);
    });
  }
}
