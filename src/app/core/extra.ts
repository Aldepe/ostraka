import { InjectionToken, type Type } from '@angular/core';

/** Something more beside the app. Only the demo has it: its controls. */
export const EXTRA = new InjectionToken<Type<unknown>>('Something more beside the app');
