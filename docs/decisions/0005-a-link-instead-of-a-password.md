# 5. A link instead of a password

**Status:** accepted, 2026-12-30

## Context

Four known people for one week. Nobody wants to make an account, and an installed page on an iPhone does not share its session with Safari.

## Decision

- Each person receives a link of one use. The secret goes after the `#`, so it never reaches a server log.
- The account is made the first time, without an address that anybody reads.
- To come in from another place, the phone that is already inside shows a code of eight numbers that lasts ten minutes and works once.
- With thirty failures in ten minutes, the door stops looking for a while.
- The database keeps the trace of the links and not the links.

## Consequences

- There are no passwords to recover nor emails to verify.
- Whoever loses the phone asks the host for another link.
