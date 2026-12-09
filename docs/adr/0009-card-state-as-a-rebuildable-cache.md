# 0009: Card state as a rebuildable cache table

- Status: Accepted
- Date: 2026-12-09
- Issue: #11

## Context

SPEC §6 makes the review log the only source of truth: card state is a cache that must be fully rebuildable from the log. Scheduling uses ts-fsrs (SPEC §9). Version 6 creates its scheduler asynchronously (it loads the model) and returns cards with `Date` fields and FSRS-7 memory values (stability, fast stability, difficulty).

Options for the state: fields on the card, or a separate table. Options for the scheduler: create it per rating, once before the app starts, or once in the background.

## Decision

- **Separate Dexie table `cardStates`**, one row per card, key `cardId`, index `due` for the study session (M3). The card stays pure content. A state row has no UUID of its own and no `createdAt`: it can be dropped and recomputed at any time.
- **Write order:** `rateCard` appends the event first, then saves the state. If saving the state fails, the log is still right: before rating, a state that is missing, unreadable or does not match the log (number of ratings, time of the last one) is rebuilt from it.
- **Rebuild = replay:** start from a new card at the card's `createdAt` and apply every rating event in order; refresh events are skipped (SPEC §9). Fuzz is on but deterministic, because ts-fsrs seeds it from the card ID and review data.
- **ts-fsrs stays inside `domain/scheduling.ts`.** It maps between the library's card and our `CardState` (ISO strings, plain numbers), validated with zod.
- **The scheduler is created once in the background:** `main.tsx` starts creating it at app start without waiting and passes the pending scheduler to the use cases. Only use cases that schedule wait for it; nothing else does. If it cannot be created, `rateCard` returns the error value `scheduler-unavailable` and the UI shows a clear message instead of failing silently; nothing is written.
- **Configuration in one place:** ts-fsrs defaults with desired retention 0.9 and fuzz on.

## Consequences

- Changing the FSRS configuration or upgrading ts-fsrs changes future intervals only. To apply it to existing cards, rebuild all states from the log (a later maintenance use case).
- The state schema mirrors FSRS-7 fields. A model with other fields means a new state schema version and a rebuild; no data is lost, because the log holds the ratings.
- App start does not wait. Creating the scheduler takes a few milliseconds (about 25 ms on a desktop); the first rating waits only if it is not ready yet.
- Option for later (M3, with the study session and #43): load ts-fsrs only with the code of the learning views instead of in the start bundle.
- Statistics never read the cache; they are computed from the log (SPEC §6).
