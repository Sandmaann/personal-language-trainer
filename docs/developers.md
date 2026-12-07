# Developer guide

How the code is organised and how to work on it. Decisions and their rationale are in [`SPEC.md`](SPEC.md) and [`adr/`](adr/).

## Setup

- Node.js 26 LTS (see `.nvmrc`), npm.
- `npm install`, then `npm run dev`.
- Line endings are LF everywhere (`.gitattributes`); Prettier checks rely on it.

## Commands

| Command                       | What it does                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run dev`                 | Vite dev server                                                                                        |
| `npm run check`               | typecheck + lint + format check + tests with coverage; must pass before every commit, CI runs the same |
| `npm run test` / `test:watch` | unit and component tests (Vitest)                                                                      |
| `npm run test:coverage`       | tests with coverage thresholds                                                                         |
| `npm run lint`                | ESLint, including layer boundaries                                                                     |
| `npm run format`              | format all files with Prettier                                                                         |
| `npm run typecheck`           | TypeScript project references (`tsc -b`)                                                               |
| `npm run build` / `preview`   | production build into `dist/` / serve it locally                                                       |

## Code structure

One npm package at the repository root ([ADR 0001](adr/0001-single-package-at-repository-root.md)).

```
app/index.html          Vite entry (Vite root is app/)
app/src/main.tsx        composition root: wires adapters into use cases
app/src/domain/         business rules, plain TypeScript
app/src/application/    use cases and ports (repository interfaces)
app/src/adapters/       port implementations (Dexie, in-memory, …)
app/src/ui/             React components and hooks
modules/<lang>/         language modules (configuration)
testdata/               freely licensed test data with source and licence
tooling/                test setup and tests for the tooling itself
```

TypeScript configs:

- `tsconfig.domain.json` for `app/src/domain`: ECMAScript only, without DOM lib or ambient `@types`. Browser and Node APIs (`document`, `localStorage`, `crypto`, …) do not type-check there; side effects such as IDs and time come in through ports. A canary file in `tooling/fixtures/domain-globals/` keeps the project non-empty and shows that `Date` and `Intl` stay available.
- `tsconfig.app.json` for the rest of `app/src` (browser).
- `tsconfig.node.json` for config files and `tooling/` tests (Node).

### Layer rule

Dependencies point inward only. `eslint-plugin-boundaries` enforces this in `eslint.config.js`:

| From          | May import                          |
| ------------- | ----------------------------------- |
| `domain`      | `domain`                            |
| `application` | `application`, `domain`             |
| `adapters`    | `adapters`, `application`, `domain` |
| `ui`          | `ui`, `application`, `domain`       |
| `main.tsx`    | all layers                          |

Also: no React or React-bound packages (`react*`) in `domain` and `application`, and `dexie` only in `adapters`. Imports that resolve to no layer are rejected too, and so are imports from new files directly under `app/src/` other than `main.tsx`. Code under `modules/` therefore needs its own element type and policy before the app imports it.

Exception for tests: test files in `application` and `ui` may import `app/src/adapters/in-memory/**`, so use cases and hooks can be tested against in-memory adapters. Production code may not. `tooling/domain-environment.test.ts` checks the domain type environment. `tooling/eslint-rules.test.ts` covers the rule with fixture files in `tooling/fixtures/`. When you change the rule, update the tests.

## Testing

- Vitest with jsdom and Testing Library; test files sit next to the code as `*.test.ts(x)`.
- Imports come from `vitest` explicitly (no globals). Every test needs an assertion (`vitest/expect-expect`).
- Domain and use cases are tested against in-memory adapters, not Dexie.
- Coverage (v8) is measured and enforced only for `app/src/domain` and `app/src/application`: 90 % for lines, branches, functions and statements. The UI has no quota. The report is printed as text in the CI log.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: `npm ci`, `npm run check`, `npm run build`. The job is named **`check`**. Do not rename it, because the `main` ruleset requires it.

## Repository settings (maintainer)

Agents do not change repository settings. They only remind the maintainer.

### Merge settings

Settings → General → Pull Requests:

- Allow squash merging only (merge commits and rebase merging off).
- Default squash commit message: pull request title and description.
- Automatically delete head branches: on.

### Ruleset for `main`

Settings → Rules → Rulesets → New branch ruleset, target the default branch, enforcement active:

- Restrict deletions.
- Require linear history.
- Require a pull request before merging; allowed merge method: squash.
- Block force pushes.
- Require status checks to pass: add **`check`** after the first green CI run (GitHub lists only checks that have run). Also turn on "Require branches to be up to date before merging".

After that, a pull request with failing CI cannot be merged.

### Secret scanning

Settings → Advanced Security (or "Code security"):

- Secret Protection / secret scanning: enable.
- Push protection: enable, so pushes that contain detected secrets are blocked.

Both are free for public repositories.
