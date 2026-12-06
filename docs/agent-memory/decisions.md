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

D-004 | 2026-12-06 | accepted | Entry sheet: save row + action grid + planned style

Context: Mockup buttons.jpg — full-width save on top, two-column action grid
below (buttons.jpg is a finance app used as layout reference).
Decision: `sheetView` renders Save as a full-width primary button, then a
two-column grid (Delete | ✓ As planned / ✎ Adjust / ✕ Skip, delete-only for
actual entries), then — plan entries only — a segmented "planned style"
control: Stick (strikethrough = done), ✕ Crossed (skipped), Still going
(no status). New `shstyle` action sets/clears the status in place without
closing the sheet. Done plans render struck-through on the timeline
(`.blk.dn`) so the chosen style is visible there.
Consequences: Statuses stay `done|skipped|undefined` — no schema change.
"As planned" still logs actual time; the style control only marks the plan.

D-005 | 2026-12-06 | accepted | Stick is a plain ✓ mark, not strikethrough (supersedes D-004 rendering)

Context: D-004 first rendered done plans struck-through; the user clarified
"Stick" must not be crossed text.
Decision: Removed the `.blk.dn` timeline strikethrough and the struck
"Stick" label; the style options are plain labels: ✓ Stick / ✕ Crossed /
Still going. Done = ✓ mark only; skipped keeps ✕ + strikethrough.
Consequences: Done and still-going plans differ only by the ✓ suffix.

D-006 | 2026-12-06 | accepted | Stick = solid outline; style order crossed/still-going/stick (supersedes D-005)

Context: After D-005 the user refined the Stick look further: a solid line,
and the style options reordered.
Decision: Done plans keep the ✓ mark and get a solid unbroken outline
(`.blk.p.dn` reuses the dashed pattern strips without the dash gap) — dashed
outline = still going, solid = done, ✕ + strikethrough = crossed. The style
segment order is now ✕ Crossed → Still going → ✓ Stick.
Consequences: No schema change; the plan visual language is
dashed/solid/struck.

D-007 | 2026-12-06 | accepted | No strikethrough anywhere for plan states (supersedes D-006 crossed look)

Context: The user asked to remove any line for crossing.
Decision: Dropped the `.blk.sk` strikethrough — crossed plans show only the
✕ mark + reduced opacity. Archived categories keep their strikethrough
(unrelated concept). The plan visual language is now: dashed outline =
still going, solid outline + ✓ = stick (done), dimmed + ✕ = crossed.
Consequences: No text is ever struck through on the timeline.

D-008 | 2026-12-06 | accepted | Correction: strikethrough restored, solid border removed (supersedes D-006/D-007)

Context: The user clarified the two previous rendering attempts were wrong:
the solid outline for Stick was a misread, and the crossed strikethrough
should not have been removed.
Decision: Reverted both — skipped plans are struck-through again (✕ + dim +
strikethrough, the original look), done plans lost the solid outline and
render as before (dashed outline + ✓ only). The style control itself
(✕ Crossed → Still going → ✓ Stick) is unchanged.
Consequences: Plan rendering matches the pre-goals visuals again; only the
style control in the sheet is new.

D-009 | 2026-12-06 | accepted | Final plan styles: crossed = no border, still going = dashed, stick = solid (supersedes D-005–D-008)

Context: Repeated corrections — the user's intended visual language is
border-based, with strikethrough kept for crossed.
Decision: Timeline plan rendering: crossed (skipped) = ✕ + strikethrough +
dimmed + NO border line (`.blk.p.sk` = tint only); still going (no status) =
dashed outline; stick (done) = ✓ + solid unbroken outline (`.blk.p.dn`).
Consequences: All three states are distinguishable by border style and mark
alone; no more strikethrough/border flip-flops — this closes the styling
thread unless the user reopens it.

D-010 | 2026-12-06 | accepted | Report period selection per photo_1–14 mockups

Context: New mockups of the reference app's period picker; user confirmed
scope (Report only), mockup-style chips, all-descending lists, and a
group-memory chip strip.
Decision: `periodSheet` gains a collapsible "Current Periods" section
(Tomorrow…Last Month as regular `pper` values, future rows dimmed), all
months/weeks/day lists run newest-first, years extend to currentYear+2
(dimmed without data), and the expanded year is one pill holding the year +
arrow + Months/Weeks toggle (`.yhead`). Quick chips follow a group state
`state.chipGroup` ('current' | 'lastN'): day/week/month picks set 'current',
range picks set 'lastN', Complete History/Custom/year keep the previous
group; every strip ends with the `Complete History · Custom` tail separated
by `·` dots. Future chips dimmed via new pure `periodIsFuture` helper.
Consequences: No schema change (period types unchanged). Absolute
day/week/month picks show the current strip with no underline; year picks
have no chips of their own.

D-011 | 2026-12-06 | accepted | Chip strips run past → future (supersedes the photo_8 order)

Context: photo_8 showed the reference app's strip future-first (Tomorrow,
Today, Yesterday); the user wants time flowing left to right.
Decision: The relative chip strip is ordered Yesterday · Today · Tomorrow ·
Last Week · This Week · Next Week · Last Month · This Month · Next Month.
Dimming, tail, dot separators and group memory are unchanged. The sheet's
Current Periods section keeps the mockup's vertical order (future first).
Consequences: Horizontal timelines read chronologically; sheet stays true
to the mockup.

D-012 | 2026-12-06 | accepted | Seven-strip chip model on chipBase (supersedes D-010/D-011 chip grouping)

Context: The user redefined the chip strips per selected period kind.
Decision: `state.chipGroup` is replaced by `chipBase: Period` — the last
real period picked (`pper` stores every pick except Complete History;
Custom never lands here). The strip derives from it: relative pick → the
nine relative periods; absolute day → all days of that month (asc); absolute
week → all weeks overlapping that month (asc, first week may start in the
previous month); month → the 12 months of its year (asc); year → years from
the first record year to the current year (asc, no future years); Last-N →
the five Last-N chips. Complete History/Custom keep the previous strip
(relative is the default — base starts at Today). Every strip ends with the
`Complete History · Custom` tail (user-confirmed) with `·` separators;
future chips dimmed via `periodIsFuture`.
Consequences: No schema change. `periodSheet` untouched. The two-group
`chipGroup` state is gone.

D-013 | 2026-12-06 | accepted | Chip strips are origin-based, not value-based (bugfix of D-012)

Context: Bug — picking "6 Dec 2026" (today) from the year drill-down showed
the relative strip: `isRelative()` compared the period VALUE, and today/±1
picked as absolute dates collided with the relative chips.
Decision: The strip kind now follows the pick ORIGIN. Relative chips and the
sheet's Current Periods rows use the new `prel` action (sets
`chipBase` + `chipRel = true` → always the relative strip); everything else
(`pper`: drill-down rows, absolute strips, Last-N) sets
`chipBase` + `chipRel = false` → the kind strip is derived from `chipBase`
even when the day equals today/±1. The value-based `isRelative` check was
removed entirely. `pper`/`prel` share `applyPeriod()` + `closePicker()`.
Consequences: Same period value can render different strips depending on
where it was picked — intended. Regression test: absolute-pick-today keeps
the month strip.

D-014 | 2026-12-06 | accepted | Perf + refactor + animation batch

Context: User asked for refactoring, speed and animation improvements.
Decision: (Perf) `stats()` now emits per-activity match `M` in its single
pass; the Report uses it instead of per-row `ovAct()` rescans (ovAct
removed). Toast became a persistent `#toast` node updated outside render()
— no double re-render per toast, no animation replay on stray renders.
`periodSheet` builds year/month `Set`s once per render. (Refactor)
`views/sheets.ts` split into `entry-sheet.ts`, `period-sheet.ts`,
`editors.ts`; shared `chips.ts` chip builder for Report + Goals; new
`periods.ts` codec as the single encode/decode of the chip protocol
(applyPeriod + gper now use it); dead CSS removed (pomodoro leftovers
.timer/.clock/.rec/@keyframes bl and .al/.ring/.subs/.subr/.sact/.nsrow/
.scount — all verified unused); `stripPack` exported from icons and reused
by storage's normIcon. (Animation) sheet dismissals slide out ~190 ms via
`closeWithAnim` (explicit ✕/backdrop only; saving closes stay instant);
`.qp` chips transition color/underline 120 ms; `.chip` selection shadow
transitions 150 ms; toast slides via opacity/transform transition.
Consequences: `ui.ts` no longer throws when #app is missing (falls back to
body — needed for happy-dom toast test). No behavior changes otherwise;
114 → 115 tests green.

D-015 | 2026-12-06 | accepted | Scoped rendering: renderView / renderSheet / renderGoals

Context: Second perf pass — every action still re-mounted the entire app.
Decision: `render()` (full) is now joined by scoped entry points in `ui.ts`:
`renderView()` replaces only the `.view` subtree (restores `#tl` scroll,
recenters chips, schedules save), `renderSheet()` replaces only the open
`.bd`/sheet subtree (scroll preserved), `renderGoals()` replaces only
`#goals` on the Plan tab, and `removeSheets()` drops open sheet nodes for
pick-applies. Action rule: data mutations, sheet mounts and tab/day switches
keep the full `render()`; UI-only view changes use `renderView()` (prev/next/
goto, calprev/calnext/calnow, rmode, rcat, catx); chip/period picks use
`removeSheets()` + `renderView()` (pper/prel/pcapply); in-sheet cosmetic
changes use `renderSheet()` (shtrack/shact/shsub/shadj, cs*/gs* pickers and
pickers' toggles, psec/pyear/pmode/pgomonth/pmonthback/pgoweek/pweekback);
gper/gtoggle use `renderGoals()`.
Also: `clsave` regression from the persistent toast fixed (it relied on
toast()'s old internal render); period-sheet Intl formatters hoisted to
module scope; `calInfo` computed once per Plan-tab render and passed into
`goalsSection(info)` (goals.ts no longer rescans blocks for week chips);
`stats().M` — see D-014.
Consequences: Same period value may look different depending on render
scope — none observed; all renders funnel through `afterRender()` so save
and chip-centering stay uniform. 115 tests green.

D-018 | 2026-12-07 | accepted | Tab-bar jump fixes (iOS)

Context: The fixed bottom bar visibly "jumped" — for tab switches the old
double-rAF workaround painted the old view snapped to the top for ~2 frames
through the translucent glass; the keyboard viewport shift moved the bar
while typing; scroll moved content under the 90% glass.
Decision: (1) `switchView` swaps the view and resets the page scroll in the
SAME rAF frame — the old content is never painted at the wrong offset; the
double-rAF split is gone. (2) A `.solid` mask class makes the bar opaque
(no blur) for ~320 ms around each swap. (3) `render()` omits the tab bar
while any sheet is open (it sits behind the backdrop anyway) — no keyboard
jump. (4) The permanent glass is heavier: 96% card over the blur.
Consequences: The bar never shows moving content during switches or typing.
Sheets opening/closing hide/show the bar; `closeWithAnim` restores it on
close. No test changes — 118 green.

D-016 | 2026-12-07 | accepted | New plan visual language (supersedes D-009)

Context: The user redefined the three plan states' looks completely.
Decision: Still going = dashed outline, 80% opacity, ` •` dot mark; ✓ Stick
(done) = NO outline (tint only), 45% opacity, ` ✓` mark; ✕ Crossed
(skipped) = solid outline, 100% opacity, ` ✕` mark. All text is normal ink
— strikethrough is gone. Marks apply to plan-track blocks only; actual
entries stay unmarked.
Consequences: Done fades away, crossed shouts — opacity ladder 45/80/100.
Class names (dn/sk) and style-control labels unchanged; only CSS meanings
and marks moved. 118 tests green.

D-017 | 2026-12-07 | accepted | Cross refinement (amends D-016)

Context: The big ink cross overlay proved too heavy; and the earlier
"no strikethrough anywhere" rule loses the classic cancelled look.
Decision: Removed the `.xout` overlay. Crossed text is struck through again
— but only the name: the name now lives in its own span (`.nm > span`) and
the ` ✕` mark is bare text after it, so the CSS
(`.blk.sk .nm > span{text-decoration:line-through}`) strikes the name while
the mark stays unstruck. Opacities unchanged (45/80/100, going already 80%).
Consequences: Crossed = solid box + struck name + clean ✕; no overlay
element in the markup. 118 tests green.
