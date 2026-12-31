import { Component, ElementRef, signal, viewChild } from '@angular/core';
import { prefersStill } from '../../draw/loop';
import { Sherd } from '../../draw/sherd';

const WRITING = 1_100;
const FALLING = 700;

/** Voting as in Athens: the name is scratched on a piece of a broken pot, and the piece goes away. */
@Component({
  selector: 'app-ostrakon',
  template: `<canvas
    #canvas
    aria-hidden="true"
    [class.on]="isOn()"
    [class.falls]="falls()"
  ></canvas>`,
  styles: `
    canvas {
      position: fixed;
      inset: 0;
      z-index: 40;
      width: min(340px, 86vw);
      margin: auto;
      visibility: hidden;
      pointer-events: none;
      filter: drop-shadow(0 0 60px #190d08);
    }
    .on {
      visibility: visible;
      animation: arrive 0.2s ease-out;
    }
    .falls {
      animation: fall 0.7s cubic-bezier(0.5, 0, 0.8, 0.5) forwards;
    }
    @keyframes arrive {
      from {
        transform: scale(0.6);
        opacity: 0;
      }
    }
    @keyframes fall {
      to {
        transform: translateY(100vh) rotate(26deg) scale(0.5);
      }
    }
  `,
})
export class Ostrakon {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly isOn = signal(false);
  protected readonly falls = signal(false);
  private sherd: Sherd | undefined;

  /** Ends when the piece has fallen. Whoever does not want movement does not wait for it. */
  async cast(name: string): Promise<void> {
    if (prefersStill()) return;
    this.sherd ??= new Sherd(this.canvas().nativeElement);
    this.falls.set(false);
    this.isOn.set(true);
    this.sherd.write(name, false);
    await wait(WRITING);
    this.falls.set(true);
    await wait(FALLING);
    this.isOn.set(false);
  }
}

const wait = (time: number) => new Promise((done) => setTimeout(done, time));
