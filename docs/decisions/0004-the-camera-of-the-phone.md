# 4. The camera of the phone, and a queue

**Status:** accepted, 2026-12-30

## Context

The four use iPhones and will be in places with poor coverage. Recording inside a page installed on the home screen loses its permission and stops without warning. A page cannot send anything while it is closed.

## Decision

- The file is chosen with a normal file field, which offers the camera and the photos of the phone.
- The photos are made smaller in the phone. Drawing them again also takes away where they were taken.
- Every file goes first to a queue kept in the phone. It is sent in pieces, one file at a time, and goes on from the last piece after a cut.
- The files are sent straight to the store with a leave for each one. They do not go through the function.

## Consequences

- A photo taken inside a cave arrives when the app is opened outside.
- With the app closed nothing is sent, and the app says so: the place of the photo shows that it is waiting.
