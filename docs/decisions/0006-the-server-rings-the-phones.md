# 6. The server rings the phones by itself

**Status:** accepted, 2026-12-31

## Context

A game opens at eight and a vote opens when the last one delivers. Somebody walking around a city does not look at an app to find out. An iPhone shows the notices of a web page only when it has been added to the home screen, only after a touch, and it stops showing them if one arrives and nothing is seen.

## Options

Who sends them:

- **A service of notices.** Less code. Another account, another company that knows who the players are, and a program of theirs inside the page.
- **A library in the function.** The usual one is made for Node and brings several more with it.
- **The function, with the cryptography that it already has.** Some two hundred lines that follow two standards, tested against the example that one of them brings.

Who looks at the clock:

- **A scheduled task of Cloudflare or GitHub.** Another place to configure and to watch. The ones of GitHub arrive late, and stop after two months without changes.
- **The database.** It can run something every few minutes and call an address.

## Decision

- The function encrypts each notice for its phone and sends it straight to the push service of the browser. Nobody in the middle can read it.
- The pair of keys is made by the server the first time and kept in its vault. Nobody has to write it anywhere.
- What is worth telling is part of the rules: a pure function that says, for each player, which games have just opened and which votes are waiting. It never says something that the app does not show.
- The database calls the server every five minutes. What opens because somebody has done something is told at once.
- Each thing has a name and is told once. A vote that opens while everybody sleeps is told in the morning, with the next game.

## Consequences

- A notice can be up to five minutes late, and the hours of a game are written in fives.
- The server writes to the addresses that the phones give, so it only takes the ones of the known push services.
- With the call every five minutes the project never goes to sleep.
- If the vault is lost, every phone has to be asked again.
