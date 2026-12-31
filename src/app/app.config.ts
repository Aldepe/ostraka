import {
  type ApplicationConfig,
  type EnvironmentProviders,
  provideBrowserGlobalErrorListeners,
  type Provider,
  type Type,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withHashLocation,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { Api } from './core/api';

export const configFor = (
  api: Type<Api>,
  more: (Provider | EnvironmentProviders)[] = [],
): ApplicationConfig => ({
  providers: [
    provideBrowserGlobalErrorListeners(),
    // What goes after the # never reaches a server, and the personal links travel there.
    provideRouter(
      routes,
      withHashLocation(),
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      // The vase turns one way to go into something, and the other way to go back to the menu.
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ to }) => {
          const isBack = to.firstChild?.routeConfig?.path === '';
          document.documentElement.classList.toggle('back', isBack);
        },
      }),
    ),
    { provide: Api, useClass: api },
    ...more,
  ],
});
