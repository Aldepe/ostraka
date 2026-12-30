import { defineConfig } from 'vitest/config';

/** The rules of the game do not need Angular nor a browser, so they are tested on their own. */
export default defineConfig({
  test: {
    globals: true,
    include: ['supabase/functions/**/*.spec.ts', 'scripts/**/*.spec.ts'],
  },
});
