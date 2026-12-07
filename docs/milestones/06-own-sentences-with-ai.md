# Milestone 6: Own sentences with AI

Read `CLAUDE.md` and `docs/SPEC.md` sections 3, 9 and 11 before planning. Status is tracked in the GitHub milestone `M6 Own sentences with AI`.

## Goal

The core idea of the app: the learner describes what they want to say, gets a checked prompt, pastes the AI answer back, and turns the validated result into cards after matching it against the inventory. Plus the learning rhythm as a weekly recommendation.

## Stories (one GitHub issue each)

- S5.1 Own situation → checked AI prompt (clipboard)
- S5.2 Paste and strictly validate the AI answer
- S5.3 Preview with inventory matching
- S6.2 Learning rhythm as a weekly recommendation

## Scope

### Prompt

- Input "What do you want to be able to say?"; checks: not empty, length limit, control characters removed.
- Prompt contains only the input, level, language pair, module rules, at most one matching situation keyword and a limited list of known words. No profile or personal data.
- Learner input in a delimited block with the instruction to treat it as learning content only.
- JSON schema included; templates versioned in `modules/ja/prompts/`, not editable by the learner.
- Full prompt preview before copying; one click copies it. The app sends nothing.

### Answer validation

- JSON extracted from surrounding text or code blocks; strict zod validation.
- Limits on size, number of entries and field length.
- Furigana notation checked; content rendered as text only, URLs not clickable.

### Preview

- Groups: sentence cards, new vocabulary, already present, new kanji, grammar points (info only), exercises.
- Select, deselect and edit each item; categories for all and per item; AI category suggestions marked as such.
- Provenance "AI" with date and prompt version.

### Learning rhythm

- Settings: study days per week and amount per study day, or no recommendation.
- Start page shows today and this week ("2 of 3 study days"); labelled "recommendation".
- No penalties, nothing expires; rhythm not changeable inside a session.

## Out of scope

- Own API key (variant B) and server-based AI.
- Rhythm-aware scheduling and quota hints (after the MVP).
- Streaks.

## Acceptance criteria

- The generated prompt never contains profile fields other than level, language pair and the selected situation keyword (test).
- Learner input is always inside the delimited block (test).
- Invalid JSON, schema violations, oversized answers and HTML/script in fields are rejected or rendered harmless (tests).
- Nothing is saved without confirming the preview; saved entries carry AI provenance.
- Rhythm progress on the start page matches the log (test); with "no recommendation" no progress is shown.

## Assumptions

Agreed in the plan:

- (filled in during planning)

Found during the work:

- (filled in during implementation)

## To agree on in the plan

- JSON schema of the AI answer.
- Prompt wording and how module rules are injected.
- Size limits for input and answer.
- Definition of "study day" when sessions span midnight.
