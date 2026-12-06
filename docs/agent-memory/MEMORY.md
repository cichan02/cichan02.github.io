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
  - Pure logic in `logic.ts` (place() overlap trim/split, stats() single
    pass incl. per-activity match `M`, periodDays, category helpers).
    Views in `src/views/` (today, calendar, report, goals, entry-sheet,
    period-sheet, editors, chips); charts.ts = SVG donuts/bars.
    `periods.ts` = the only encode/decode of the `d:/w:/m:/y:/rN/all` chip
    protocol (used by report, sheets, actions).
  - Toast is a persistent `#toast` node updated outside render() (D-014);
    sheet dismissals animate out via `closeWithAnim` (~190 ms), data-saving
    closes are instant. `stats().M` replaced the O(categories × blocks)
    ovAct rescans in the Report.
  - Scoped rendering (D-015): `render()` full; `renderView()` view-only
    subtree; `renderSheet()` open-sheet subtree (scroll preserved);
    `renderGoals()` #goals only; `removeSheets()` for pick-applies.
    Rule: data mutations/sheet mounts → full; UI-only → scoped.
  - Plan visual language (D-016/D-017): going = dashed, 80%, ` •`; done =
    no outline, 45%, ` ✓`; crossed = solid, 100%, ` ✕` + struck name (mark
    unstruck — name in `.nm > span`, mark outside).
  - Tab bar (D-018): bar hidden while a sheet is open; swap+scroll in one
    rAF frame with a `.solid` opaque mask (~320 ms) around switches; glass
    at 96% card.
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
- [2026-12-06] Report period selection per photo_1–14 mockups (D-010/D-012):
  sheet "Current Periods" section (Tomorrow…Last Month, future dimmed via
  `periodIsFuture`), lists newest-first, future years (+2) dimmed, expanded
  year = `.yhead` pill with inline Months/Weeks toggle. Quick chips derive
  from `state.chipBase` (last real pick): relative → 9 relative chips,
  absolute day → its month's days, absolute week → its month's weeks,
  month → its year's 12 months, year → first-record..current years,
  range → Last 7..365 — all ascending past→future; CH/Custom keep the
  previous strip; tail "Complete History · Custom" with `·` separators.
  Strips are ORIGIN-based (D-013): relative chips + sheet Current Periods
  rows use `prel` (always relative strip); drill-down/absolute picks use
  `pper` (kind strip even for today/±1). Report tab only — goals chips
  untouched.
