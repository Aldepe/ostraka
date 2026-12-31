# 9. The rehearsal becomes the trip

**Status:** accepted, 2026-12-31

## Context

There were going to be two places: one to rehearse, with its clock in the hands of the host, and an empty one for the trip, with another server and another address. Each player would have to come in twice, put two icons in the home screen and say yes to the notices twice. The second time would be the day before flying.

## Options

- **Two servers.** Something can be tried during the trip exactly as it is there. Two of everything to look after, and the players start from nothing when there is less time.
- **The same one.** The rehearsal ends, it is emptied, and the trip is played there. What has been tried is what is used, down to the phone of each one. During the trip there is no other place to try a change with real phones.

## Decision

- The same one. The host ends the rehearsal in the workshop: the files are taken away, the game starts again, the clock is the one of the wall and nobody can move it any more. It asks twice, because there is no way back.
- **What is sealed stays closed in a rehearsal.** Moving the clock to see how the app works would spoil the only thing that is played blind. The server decides it, not the content.
- Each time that a game starts again it is another edition, and the phones forget the cards that they had already looked at.
- It lives in GitHub Pages, where the rehearsal was. The rules about what the page can load, that were in the headers of the other host, are written in the page.
- What reaches `main` is published, so `develop` can move during the trip without anybody noticing. To go back, the same workflow publishes an older version.

## Consequences

- A change during the trip is tried in the computer and with the invented game, that lives in the same server and has its own players.
- A page cannot say in itself that nobody else can put it in a frame.
- The task that every morning looked at the server is not needed: the clock of the notices calls it every five minutes.
