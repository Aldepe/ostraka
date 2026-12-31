# Ostraka

A mobile web app to play a private, week-long game of photo challenges with a few friends.

An _ostrakon_ is a piece of broken pottery. In ancient Athens people scratched a name on one to vote.

![Four figures of an old pot around an amphora](public/preview.png)

> The real challenges are not here, on purpose. This repository has the engine and an invented game to try it.

## What it does

- A menu with a button for the game of the day and one for the game of each person. A dot says where something is waiting.
- Each game is one sentence and the only button that matters now. Some deal a secret card, some ask for photos or videos, some end in a vote that is blind until the last one has voted.
- Every day there is also a picture to copy, and the copy stays next to it.
- Nobody starts the next day without voting the one before.
- Photos are taken with the camera of the phone and wait in a queue when there is no coverage.
- A phone can be told when a game opens and when it is time to vote, even with the app closed.
- What is closed for a year is remembered by the calendar of each phone.
- In the end all of them come together in one picture. Until then it is a secret.

## How it is made

- **The rules are one pure function.** `supabase/functions/_shared/game` receives a state and an action and returns the new state, or what one player may see. The server and the demo run exactly the same code.
- **A challenge is data.** It is built with blocks: a deal, some slots for photos, papers that open, pointing at somebody, a vote. The engine does not know what is being played.
- **What a player must not see never leaves the server.** The view is built by adding what is allowed, not by hiding the rest.

Angular, Supabase (Postgres, Auth, Storage, Realtime and one Edge Function), Vitest and Playwright. The reasons are in [docs/decisions](docs/decisions).

| Where                             | What                                                           |
| --------------------------------- | -------------------------------------------------------------- |
| `supabase/functions/_shared/game` | The rules, the types of the content and the invented game      |
| `supabase/functions/_shared`      | The server, without anything of Supabase, so it can be tested  |
| `supabase/functions/game`         | Its connection with Supabase                                   |
| `supabase/migrations`             | The database                                                   |
| `src/app/draw`                    | Letters, figures and scenes, drawn from data                   |
| `src/app/core`                    | The state of the app, the two servers it can use and the queue |
| `src/app/features`                | The screens                                                    |

## Try it

Node 24 is needed.

```bash
npm ci
npm start           # the demo, at http://localhost:4220
npm test            # the rules, the server and the drawings
npm run build:demo && npm run e2e
```

The demo has controls to change of person and of day, and it does not need a server.

## Put it somewhere

1. Make a Supabase project and run `supabase/migrations` in order.
2. Bundle and deploy the function `game`, with `verify_jwt` off: it checks who is calling by itself.
3. Write a game with the types of `content.ts` and check it with `npm run fill -- check --content file.mjs`.
4. Follow `scripts/fill.mjs` to make the personal links and send the content, with the pictures that have to be copied.
5. Start its clock, so that the phones are told what opens: `select game.wind('https://….supabase.co/functions/v1/game');`
6. Write the address and the publishable key of the project in the configuration of `angular.json`, build and serve `dist` from any static host.

To keep a copy of a game, `npm run copy` brings to the computer what has happened and every file, and `npm run fill -- send … --state` goes back to it.

There are four workflows, off until somebody writes their variables in the repository:

| Workflow    | What it does                                                                         | It needs                                                                               |
| ----------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `rehearsal` | What is in `develop`, with the server of the rehearsal, in GitHub Pages              | The variable `REHEARSAL` with a `yes`                                                  |
| `publish`   | The version of a tag, in Cloudflare. It goes back by itself if the quick look fails  | `WEB_URL`, `SERVER_URL`, `CLOUDFLARE_ACCOUNT_ID` and the secret `CLOUDFLARE_API_TOKEN` |
| `rollback`  | The version before, by hand                                                          | The same                                                                               |
| `watch`     | Looks at it every twenty minutes during the trip, and writes when it does not answer | `WEB_URL` and `SERVER_URL`                                                             |

What breaks in the phones and in the server is written down in the table `game.slips`, and the host is told: `select * from game.slips order by at desc`.

How to work here is in [CONTRIBUTING.md](CONTRIBUTING.md).
