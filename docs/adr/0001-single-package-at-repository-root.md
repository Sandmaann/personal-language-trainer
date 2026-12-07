# 0001: Single package at the repository root

- Status: Accepted
- Date: 2026-12-07
- Issue: #1

## Context

The SPEC draft placed the single app package in `app/`. The repository also holds `modules/` (language modules), `testdata/`, `docs/`, and later `server/`. Git hooks (husky, commitlint), CI and Claude Code hooks run from the repository root. With `package.json` in `app/`, every hook and CI step needs `cd app`, and `modules/` lies outside the package, so Vite (`fs.allow`), TypeScript and ESLint each need extra configuration to reach it.

## Decision

One npm package at the repository root holds all tooling and configuration (`package.json`, `tsconfig*.json`, `vite.config.ts`, `eslint.config.js`). App sources live in `app/` (Vite `root: 'app'`), language modules in `modules/`, test data in `testdata/`. No workspaces or monorepo tooling.

## Consequences

- Hooks, CI and scripts run from the root without directory changes; `modules/` and `testdata/` are importable without extra configuration.
- Vite needs `root: 'app'` and `build.outDir: '../dist'`; Vitest sets its own root to the repository so tests in `tooling/` are found.
- When `server/` (Python) arrives, it gets its own tooling in its folder; the root `package.json` stays the frontend package. If a second JS package is ever needed, this decision is revisited (workspaces).
