# Ostraka

A mobile web app to play a private, week-long game of photo challenges with a few friends.

An _ostrakon_ is a piece of broken pottery. In ancient Athens people scratched a name on one to vote.

> The real challenges of the game are not here, on purpose. This repository has the engine and an invented game to try it.

## How it is made

- **The rules are one pure function.** `supabase/functions/_shared/game` receives a state and an action and returns the new state, or what one player is allowed to see. The server and the demo in the browser run exactly the same code.
- **A challenge is data.** It is built with blocks: a deal, some slots for photos, papers that open, pointing at somebody, a vote. The engine does not know what is being played.
- **What a player must not see never leaves the server.** The view is built by adding what is allowed, not by hiding the rest.

## Try it

```bash
npm ci
npm test
npm start
```
