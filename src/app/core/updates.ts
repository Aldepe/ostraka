import { inject, Injectable } from '@angular/core';
import { SwUpdate, type VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Changes to the new version when nobody is looking, so it never cuts what somebody is doing. */
@Injectable({ providedIn: 'root' })
export class Updates {
  private readonly worker = inject(SwUpdate);

  start(): void {
    if (!this.worker.isEnabled) return;
    let isReady = false;
    this.worker.versionUpdates
      .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
      .subscribe(() => (isReady = true));
    // A cache that was broken is only fixed by starting again.
    this.worker.unrecoverable.subscribe(() => location.reload());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && isReady) location.reload();
      if (document.visibilityState === 'visible')
        void this.worker.checkForUpdate().catch(() => false);
    });
  }
}
