/**
 * Serves the files of the app and, every morning, looks whether the server is awake. The free plan puts to
 * sleep a project that nobody uses, and this one has to be there a year later. When it does not answer the
 * run fails, and Cloudflare tells whoever has asked to be told.
 */
export default {
  fetch: (request, env) => env.ASSETS.fetch(request),

  async scheduled(_event, env) {
    const response = await fetch(`${env.SERVER}/functions/v1/game`);
    if (!response.ok) throw new Error(`The server said ${response.status}.`);
  },
};
