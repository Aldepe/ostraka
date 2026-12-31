import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';

interface Place {
  onActionClick?: { default?: { url?: string } };
}

/** A notice that is touched takes to its place. When the app was closed, the phone opens it already there. */
@Injectable({ providedIn: 'root' })
export class Clicks {
  private readonly push = inject(SwPush);
  private readonly router = inject(Router);

  start(): void {
    this.push.notificationClicks.subscribe(({ notification }) => {
      const url = (notification.data as Place | undefined)?.onActionClick?.default?.url;
      if (url?.startsWith('#/')) void this.router.navigateByUrl(url.slice(1));
    });
  }
}
