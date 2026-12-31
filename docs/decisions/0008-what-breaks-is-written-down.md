# 8. What breaks is written down in our own table

**Status:** accepted, 2026-12-31

## Context

The game is played once, by a few people who are on a trip. If something breaks in one phone they will say "it does not work", days later, and it will not be possible to repeat it. The log of the server is deleted after a day.

## Options

- **A service for errors.** Very good at it. Another account, more to download in a page that has to open with bad coverage, and another company that sees what the players do.
- **The log of the server.** It is already there. It does not know what happens in the phones, and it forgets too soon.
- **A table.** One more action of the server and one place in the app that catches what nobody has caught.

## Decision

- A phone says what has broken, in which version of the app and in which kind of phone. Without the addresses that may come with the error, because one of them can be the key of something.
- The host is told, once a day for each kind of failure.
- What breaks without coverage waits in the phone and is said later.
- **Being without coverage is not a failure**, and it has its own name in the code. Each browser says it with other words, so nobody looks at the words: whatever goes to the network goes through one function, and what it cannot reach is always the same.
- That function also keeps the service worker out of the way. It is there to open the app without a network, but for everything else it answers with an error 504, as if it were the server, and that cannot be told from a failure.

## Consequences

- There is a limit for each player and day, and everything is deleted after ninety days or with the game.
- To see it: `select * from game.slips order by at desc`.
- A phone that is not in any game cannot say anything.
