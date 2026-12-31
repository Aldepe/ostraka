# 3. Public code, private content

**Status:** accepted, 2026-12-30

## Context

The repository is public and the players must not find out what they are going to play.

## Decision

- A challenge is data made of blocks: a deal, some slots, papers, a vote… The code knows the blocks and not what is being played.
- The drawings are data too. A scene in the code would tell what the challenge is about.
- The real content lives outside of the repository and is sent to the server with a key of one use. The tests play an invented game.
- Part of the content can be sealed with a key that only the server has, so that whoever organises the game can also play it.
- `npm run opaque` looks for a list of private words in the files, in their names and in the commits. It runs before each commit and in the CI. The list is not in the repository either.

## Consequences

- A new challenge does not need new code, unless it needs a new block.
- Nobody can see in the repository what the app is really like. There is a demo for that.
