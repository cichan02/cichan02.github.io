# Decisions

Append-only decision log. Add new entries at the end; never rewrite, reorder, or delete
existing ones. One entry per decision.
Format: `D-NNN | date | status | title`, then Context / Decision / Consequences.
Status values: `proposed`, `accepted`, `accepted (target)`, `open`, `superseded by D-NNN`.
