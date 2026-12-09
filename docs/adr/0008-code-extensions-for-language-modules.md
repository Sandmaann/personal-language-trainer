# 0008: Code extensions for language modules

- Status: Accepted
- Date: 2026-12-09
- Issue: #9

## Context

ADR 0007 made a language module JSON and left open how code that belongs to one language is added. The first case is the furigana parser ported from jlpt-prep (#9): it recognises kanji and kana and cannot be expressed in JSON. The core must stay free of Japanese rules (SPEC §5, `tooling/language-neutral-core.test.ts`), the UI may not import modules, and module code must stay testable without a browser. Options considered: the parser in `domain` with an exception to the guard test, a plugin registry discovered at runtime, typed functions next to the JSON.

## Decision

- **A module is its JSON plus optional typed functions.** `modules/<lang>/index.ts` exports the validated configuration and an object implementing `LanguageExtensions`, an interface in `domain` whose members are all optional (first member: `parseRubyText(text): RubySegment[]`). The core defines only neutral types such as ruby segments and a neutral fallback for each member; the language rules live in the module.
- **Registered by hand in the composition root.** `main.tsx` picks the module for the target language and passes its functions to use cases and, through `AppServices`, to the UI. No registry, no discovery.
- **Module code follows the domain rules.** It is type-checked with `tsconfig.domain.json` (no DOM), may import only from `domain`, and is tested with Vitest next to the code.
- **Ported code keeps its licence.** Files ported from other projects carry the original copyright notice in their header, and the licences page credits the source.

## Consequences

- Members of `LanguageExtensions` are optional; the core has a neutral fallback for each (plain text for `parseRubyText`). A module without special rules is JSON only. A new language-specific capability means a new optional member plus its fallback.
- The UI stays free of module imports; components receive language functions only through services, which also keeps them testable with stubs.
- Module code is covered by tests but not by the coverage threshold or mutation testing, which apply to `domain` and `application` only. Extending them to `modules/` is a later decision.
