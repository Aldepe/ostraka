import { provideEnvironmentInitializer, inject, isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { App } from './app/app';
import { configFor } from './app/app.config';
import { Bell } from './app/core/bell';
import { Clicks } from './app/core/clicks';
import { SupabaseApi } from './app/core/supabase-api';
import { Updates } from './app/core/updates';

const config = configFor(SupabaseApi, [
  // It is what opens the app without coverage.
  provideServiceWorker('ngsw-worker.js', {
    enabled: !isDevMode(),
    registrationStrategy: 'registerWhenStable:10000',
  }),
  provideEnvironmentInitializer(() => {
    inject(Updates).start();
    inject(Clicks).start();
    // Each time that the app is opened it checks that this phone can still be told.
    inject(Bell);
  }),
]);
bootstrapApplication(App, config).catch((error: unknown) => console.error(error));
