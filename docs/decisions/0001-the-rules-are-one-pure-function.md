# 1. The rules are one pure function

**Status:** accepted, 2026-12-30

## Context

The game has deals, votes, doors between days and things that only one person can read. It has to behave the same in the server and in a demo without a server, and it has to be possible to play a whole trip in a test.

## Options

- **Rules in SQL.** The database guards everything by itself. The tests need a database, and the demo would need the rules written twice.
- **A table for each thing and an endpoint for each action.** What everybody knows. Many moving parts for a game of four people that lasts a week.
- **One document and three functions.** `settle` deals what has just opened, `act` applies what somebody does and `view` builds what one person can see.

## Decision

The third. The state of a game is one JSON document in one row, with a version. Who writes says which version they read: if somebody was faster, it is done again on top of what the first one left.

## Consequences

- The same code runs in the function, in the demo and in the tests.
- Two phones that press at the same time are a test and not a doubt.
- It does not scale to a game with thousands of people. It does not have to.
