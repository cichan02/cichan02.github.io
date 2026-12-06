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
