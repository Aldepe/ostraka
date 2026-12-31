import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { configFor } from './app/app.config';
import { DemoApi } from './app/core/demo-api';
import { EXTRA } from './app/core/extra';
import { DemoBar } from './app/features/demo/demo-bar';

/** The same app without a server: the whole game lives in the page. */
const config = configFor(DemoApi, [{ provide: EXTRA, useValue: DemoBar }]);
bootstrapApplication(App, config).catch((error: unknown) => console.error(error));
