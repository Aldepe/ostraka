// A quick look at the app once it is published: node scripts/smoke.mjs <address of the app> <address of the server>
const [url, server] = process.argv.slice(2);
const check = (what, isRight) => {
  console.log(`${isRight ? 'Right' : 'WRONG'}: ${what}`);
  process.exitCode ||= isRight ? 0 : 1;
};

const page = await fetch(url);
const html = await page.text();
check('the page opens', page.ok && html.includes('<app-root'));
// The rehearsal is in the pages of GitHub, and there nobody can choose the headers.
if (!new URL(url).host.endsWith('.github.io')) {
  check('it is not in the search engines', page.headers.get('X-Robots-Tag')?.includes('noindex'));
  check('it has its security headers', page.headers.has('Content-Security-Policy'));
}
const [script] = html.match(/main-[\w-]+\.js/) ?? [];
check('the program is there', script && (await fetch(new URL(script, url))).ok);
check('it opens without coverage', (await fetch(new URL('ngsw.json', url))).ok);
check('it can be installed', (await fetch(new URL('manifest.webmanifest', url))).ok);

const pulse = await fetch(`${server}/functions/v1/game`);
check('the server is awake', pulse.ok && (await pulse.json()).up === true);
const stranger = await fetch(`${server}/functions/v1/game`, {
  method: 'POST',
  body: '{"do":"view"}',
});
check('it does not let strangers in', stranger.status === 401);
