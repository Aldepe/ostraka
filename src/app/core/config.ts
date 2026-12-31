/** Which server is used. Each build says its own, and the demo has none. Both values are public. */
declare const SUPABASE_URL: string;
declare const SUPABASE_KEY: string;

export const config = {
  url: typeof SUPABASE_URL === 'string' ? SUPABASE_URL : '',
  key: typeof SUPABASE_KEY === 'string' ? SUPABASE_KEY : '',
};
