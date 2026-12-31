# 7. The calendar of each phone remembers what is closed for a year

**Status:** accepted, 2026-12-31

## Context

A challenge can stay closed until a day that comes a year later. By then nobody opens the app any more, somebody has changed of phone and somebody has deleted it. The notices of the server may still arrive, but nobody can promise that the permission lasts that long.

## Options

- **Only the notices.** Nothing to do for the players, and nothing to lean on if they stop arriving.
- **An e-mail.** It needs the address of each player, which the game does not ask for, and somebody to send it.
- **A file made by the page.** The usual way in a computer. An iPhone does nothing with it when the page has been added to the home screen ([WebKit 275288](https://bugs.webkit.org/show_bug.cgi?id=275288)).
- **An address of the server that answers with a day for the calendar.** It is a normal link, and every phone knows what to do with one of those.

## Decision

- The server gives the day in an address, and the app shows it as a link next to what has been closed. It also sends a notice that day, at noon, to whoever left something.
- A link is opened outside of the app, where nobody knows who is asking. So the address carries what the day says, signed with the key that the server already has for the notices. It gives nothing that is not written in the address itself, and it does not answer to one that it has not written.
- The hour has no time zone. It is noon wherever the phone is.

## Consequences

- The calendar keeps its own copy: it works even if the server no longer exists.
- If the key of the server is lost, the links that have not been used stop working. The app gives new ones.
- The page of that day shows what has been opened, because that is where the notice leads.
