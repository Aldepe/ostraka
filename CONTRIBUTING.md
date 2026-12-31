# How to work in this repository

## Branches

Git Flow: `main` is what is being played with and `develop` what comes next. Everything is done in `feature/name` or `bugfix/name` from `develop`, and it comes back with `git merge --no-ff`. An urgent fix starts from `main` as `hotfix/x.y.z`. Every version that reaches `main` has a tag.

## Commits

Small, in English, one idea each, with the type first: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`, `security`, `build` or `ci`.

## What cannot enter

This repository is public and the game is a secret. Nothing about the real challenges or the real people: not in the code, the tests, the commits, the branches, the issues or the screenshots. `npm run opaque` checks it before each commit. Turn it on in a new copy with:

```
git config core.hooksPath .githooks
```

It needs the list of private words, in `../ostraka-privado/palabras.txt` or, in base64, in the variable `OSTRAKA_WORDS`.

## Before asking for a merge

```
npm run format:check
npm run lint
npm test
npm run build:demo && npm run e2e
```

With `BROWSER_CHANNEL=msedge` the browser tests use the one of the PC. The CI plays them also with WebKit, which is what an iPhone has inside.

## Decisions

Anything that is expensive to undo is written down in `docs/decisions` before it is built. When a decision changes, a new one replaces it and the old one stays, marked as replaced.
