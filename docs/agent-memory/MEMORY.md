# Memory

Mutable (edit, overwrite, prune and etc.). Keep entries short and actionable.

## Project
- [2026-12-06] "Double Day" — mobile-first PWA (Vite + vanilla TS, no framework):
  plan-vs-actual day planner, data in localStorage only.
  - Rendering: `ui.ts` render() re-renders #app.innerHTML; event delegation via
    `data-a` attributes handled by exhaustive ACTIONS table in `actions.ts`.
  - State: single mutable object in `state.ts`; persistence `storage.ts`
    (schema v4, key `doubleDay_v2`, strict validate() → DataError, never
    overwrite corrupted store; debounced save; nested versioned backups).
  - Pure logic in `logic.ts` (place() overlap trim/split, stats/ovAct,
    periodDays, category helpers). Views in `src/views/` (today, calendar,
    report, sheets, settings); charts.ts = SVG donuts/bars.
  - Domain: activities + subactivities (trash → Uncategorised stub), blocks on
    plan/actual tracks (10-min grid, 06:00–24:00), per-activity stopwatches
    (no UI since 2026-12-06 — pomodoro timer removed for now; `timers` stays
    in the schema, running recordings are dropped on load), closed days are
    read-only, report periods memorized.
  - Tests: vitest + happy-dom in tests/ (logic, storage, views).
    CI: GitHub Actions deploys to Pages on push to master (npm test + build).
- [2026-12-06] Goals feature: `Goal {id,n,i,c,act|null,sub?,period,limit}`
  (act null = all categories). Plan tab = month calendar + stacked goals
  lists (day/week/month/year, each with its own chips + card in
  `views/goals.ts`); editor sheet in `views/sheets.ts` goalSheet(). Year
  calendar mode removed; tabs order Today·Plan·Report·Settings (swapped
  back at user request same day).
