# 0012 Undo deletes the last rating

- Status: Accepted
- Date: 2026-12-10

## Context

A mistyped rating (a `1` instead of a `3`) changes the next due date and the session summary. Learners know an "undo" from Anki and expect it in the session (S3.10). The review log has been append-only (SPEC §6); card state is a cache rebuilt from it (ADR 0009). An undo event that voids a rating would keep the log append-only, but every reader (scheduling, queue, summary, later statistics and sync) would have to know about it. The maintainer decided that undo deletes the event, and SPEC §6 now allows exactly that.

## Decision

- **`ReviewLog.remove(id)`** deletes one event. Only the use case `undoLastRating` calls it; nothing else updates or deletes events.
- **`undoLastRating({ since })`** deletes the latest `rating` event at or after the session start `since`, rebuilds that card's state from the remaining events (the state of a new card when none are left) and returns the card id. Refresh events are never undone.
- **Repeatable within the session:** each undo takes the next older rating, back to the session start. Ratings of earlier sessions stay untouched.
- **Order:** the event is deleted first, then the cache is rebuilt. If the rebuild fails, the cache is stale; `rateCard` already rebuilds a cache that does not match the log (#11).
- **In the session:** a button "Undo" and a key (default `z`, changeable like all keys) after at least one rating in this session. The undone card shows again from its question; queue, counters and summary are rebuilt from the data as after every rating (ADR 0010).

## Consequences

- The log is no longer strictly append-only; the exception is limited to ratings of the current session and to one use case.
- Statistics computed later never see undone ratings, which is what the learner meant.
- A later sync may only delete ratings that have not been synced yet; how that is marked is settled with sync.
- Undo after a reload works, because the session start is in the URL (ADR 0010).
