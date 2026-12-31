# 2. What is not yours never leaves the server

**Status:** accepted, 2026-12-30

## Context

Four curious friends, some of them programmers. If a secret travels to the phone, even hidden, somebody finds it.

## Decision

- The phone never touches a table. Everything goes through one function, and the tables are in a schema that the API does not serve.
- `view` starts empty and adds what this person can see. It does not start from everything and take things away: forgetting something hides it instead of showing it.
- The name of a file is a random number. The address of a file is signed for an hour, and only if the view of whoever asks for it contains that file.
- The live notice says only that something has changed. Each phone asks again and receives its own view.

## Consequences

- A blind vote is blind also for whoever opens the developer tools.
- Each action answers with the whole view. It is about 20 kB, and there are only a few hundred in the whole trip.
