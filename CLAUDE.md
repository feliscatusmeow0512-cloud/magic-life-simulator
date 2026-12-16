# Magic Life Sim (Web Text-Based - Phase 1)

A realistic, constraint-driven fantasy life simulation built with Vite, React, TypeScript, Tailwind CSS, Zod, and Vitest. No graphics—focus on grounded world mechanics, astronomy, weather Markov chains, natural disasters, human physiology, psychology, and strict Bounded Agency rules.

## Commands
- Install dependencies: `npm install`
- Dev server: `npm run dev`
- Run tests: `npx vitest run`
- Type check: `npx tsc --noEmit`
- Build: `npm run build`

## Project Map
- `src/engine/` — Pure TypeScript game logic. No React, DOM, or `localStorage` imports allowed here.
- `src/engine/schemas.ts` — Single source of truth for all data structures (Zod schemas + inferred TS types).
- `src/engine/rng.ts` — Seeded PRNG (Mulberry32) with Poisson and Power-law distributions.
- `src/engine/astronomyAndWeather.ts` — Solar declination, daylight duration, lunar synodic phase, ambient lux, Markov chain weather, diurnal thermal lag, and Poisson/Power-law natural disasters.
- `src/engine/physiologyAndPsych.ts` — Mifflin-St Jeor BMR + MET, hydration, thermoregulation, Borbély Two-Process sleep pressure (`S` and `C`), Tobler's Hiking Function, and psychological overrides.
- `src/engine/constraintGate.ts` — Bounded Agency enforcement (`evaluateActions` and `assertActionPermitted`).
- `src/engine/gameLoop.ts` — Pure immutable state transition (`createInitialWorldState`, `stepGame`).
- `src/App.tsx` — 3-column text-based React + Tailwind UI with localStorage persistence.
- `tests/phase1.test.ts` — Vitest unit tests covering astronomy, physics, disasters, and Constraint Gate locks.

## Core Rules
- Keep engine functions pure and immutable: `(state, action) => nextState`.
- Every in-game action must obey physical, biological, psychological, disaster, and curfew constraints. Never bypass `ConstraintGate` to help the player succeed.
- Validate all state transitions and loaded save files against `WorldStateSchema`.
- Write or update Vitest tests in `tests/` whenever adding or changing engine logic.

## Done Criteria (Pass/Fail)
Before reporting a task as complete, run and confirm:
1. `npx tsc --noEmit` exits with 0 errors.
2. `npx vitest run` passes 100% of tests.
3. No React or browser APIs are imported inside `src/engine/`.
