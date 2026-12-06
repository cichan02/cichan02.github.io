# Decisions

Append-only decision log. Add new entries at the end; never rewrite, reorder, or delete
existing ones. One entry per decision.
Format: `D-NNN | date | status | title`, then Context / Decision / Consequences.
Status values: `proposed`, `accepted`, `accepted (target)`, `open`, `superseded by D-NNN`.

D-001 | 2026-12-06 | accepted | Schema v4: goals as entities, legacy map discarded

Context: The old `goals` field (`Record<actId, hours>`, schema ≤3) had no UI.
The new Goals feature (mockups 1_goals.jpg … 8-several-lists.jpg) needs richer
data: title, icon, colour, category/subcategory or all-categories target,
repeat period (day/week/month/year), limit in hours.
Decision: `AppData.goals` becomes `Goal[]` (SCHEMA_VERSION 4, accepted
versions 2–4). On migration, the legacy map is discarded (user-confirmed) —
it was never visible or editable.
Consequences: v≤3 payloads lose nothing user-facing. Goals referencing a
trashed category re-point to `uncat`; goals tracking a deleted sub drop the
sub and track the whole parent; a moved sub updates the goal's parent id.

D-002 | 2026-12-06 | accepted | Pomodoro timer removed for now

Context: The pomodoro card (category chips, 25/5 countdown, stop) is removed
by user request; "for now" suggests it may return.
Decision: Removed all user-facing pomodoro code (card in `views/today.ts`,
`pomact/pomdur/pomstart/pomstop` actions, `startRecording/stopRecording/
finalizePomodoro`, `state.pomDur/pomAct`, main.ts intervals). The `Pomodoro`
type and `AppData.pomodoro` field were removed too; old payloads carrying the
field are accepted (unknown keys are ignored) — no schema bump. `timers` and
the live-block infrastructure stay.
Consequences: Nothing can start or stop a recording; load and backup import
drop running recordings instead of resuming them. Re-adding the timer later =
restore UI + actions + a small storage field, no migration.

D-003 | 2026-12-06 | accepted | "How did the plan go?" section removed

Context: The Today-tab confirm-cards section (per-plan-entry As planned /
Adjust / Skip buttons) is removed by user request.
Decision: Dropped `confirmCards()` and the `aspl`/`adj`/`skip` actions. Plan
review still exists inside the entry sheet (`shdone`/`shadj`/`shskip`), so a
plan block can be confirmed by tapping it on the timeline.
Consequences: The only way to confirm a plan is now the entry sheet; closed
days remain read-only through the shared guards.
