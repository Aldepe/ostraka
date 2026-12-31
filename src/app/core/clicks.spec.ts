import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { Clicks } from './clicks';

function open() {
  const notificationClicks = new Subject<object>();
  const gone: string[] = [];
  TestBed.configureTestingModule({
    providers: [
      { provide: SwPush, useValue: { notificationClicks } },
      {
        provide: Router,
        useValue: { navigateByUrl: (url: string) => Promise.resolve(gone.push(url)) },
      },
    ],
  });
  TestBed.inject(Clicks).start();
  const touch = (url?: string) =>
    notificationClicks.next({
      action: '',
      notification: {
        data: url === undefined ? undefined : { onActionClick: { default: { url } } },
      },
    });
  return { gone, touch };
}

describe('a notice that is touched', () => {
  it('takes to its day when the app is already open', () => {
    const { gone, touch } = open();
    touch('#/dia/2');
    expect(gone).toEqual(['/dia/2']);
  });

  it('takes nowhere else', () => {
    const { gone, touch } = open();
    touch('https://evil.example/');
    touch();
    expect(gone).toEqual([]);
  });
});
