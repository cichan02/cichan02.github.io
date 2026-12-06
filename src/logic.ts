import { D0, D1, UNCAT } from './constants';
import { daysBetween, lastDays, shift, TODAY, weekStartOf, dkey, pad } from './dates';
import type { Block, DonutItem, Goal, GoalPeriod, GoalSel, Period, StatsResult, Timer, Track } from './types';

let counter = 0;

/** Collision-safe id for new blocks. */
export const uid = (): string =>
  'b' + Date.now().toString(36) + (++counter).toString(36) + Math.random().toString(36).slice(2, 6);

/** Build a Block, omitting optional fields instead of storing `undefined`. */
export function mkBlock(
  base: { id?: string; track: Block['track']; day: string; start: number; end: number; act: string },
  extra?: { sub?: string | null; name?: string; status?: Block['status'] }
): Block {
  const b: Block = { id: base.id ?? uid(), track: base.track, day: base.day, start: base.start, end: base.end, act: base.act };
  if (extra?.sub) b.sub = extra.sub;
  if (extra?.name) b.name = extra.name;
  if (extra?.status) b.status = extra.status;
  return b;
}

const ov = (a1: number, a2: number, b1: number, b2: number): number =>
  Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

/**
 * Insert a block, trimming/splitting any overlapping blocks on the same
 * track and day. Pure: returns a new array, does not mutate `blocks`.
 */
export const place = (blocks: Block[], b: Block): Block[] => {
  const out: Block[] = [];
  for (const o of blocks) {
    if (o.id === b.id) continue; // replace: the old version is dropped, b is pushed below
    if (o.track !== b.track || o.day !== b.day || o.end <= b.start || o.start >= b.end) {
      out.push(o);
      continue;
    }
    if (o.start < b.start) out.push({ ...o, end: b.start });
    if (o.end > b.end) out.push({ ...o, id: uid(), start: b.end });
  }
  out.push(b);
  return out;
};

/** The block currently being recorded by a running timer. */
export const liveBlock = (timer: Timer, minuteNow: number): Block => {
  const start = Math.max(D0, Math.floor(timer.startMin / 10) * 10);
  const end = Math.min(D1, Math.max(start + 10, Math.ceil(minuteNow / 10) * 10));
  return { id: 'live', track: 'actual', day: timer.day, start, end, act: timer.act, live: true };
};

const minuteOfDay = (): number => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Blocks of one day and track, sorted by start; includes every live recording. */
export const getBlocks = (blocks: Block[], day: string, track: Track, timers: Record<string, Timer>): Block[] => {
  const out = blocks.filter(b => b.day === day && b.track === track);
  if (track === 'actual') {
    for (const k in timers) {
      const t = timers[k];
      if (t && t.day === day) out.push(liveBlock(t, minuteOfDay()));
    }
  }
  return out.sort((a, b) => a.start - b.start);
};

/** Plan/actual totals per activity plus overall match, across `days`.
 *  Single pass: group blocks by day once instead of rescanning the whole
 *  list per day (noticeable on iPhones with long histories). */
export const stats = (blocks: Block[], timers: Record<string, Timer>, days: string[]): StatsResult => {
  const byDay = new Map<string, { p: Block[]; a: Block[] }>();
  for (const d of days) byDay.set(d, { p: [], a: [] });
  for (const b of blocks) {
    const slot = byDay.get(b.day);
    if (!slot) continue;
    (b.track === 'plan' ? slot.p : slot.a).push(b);
  }
  const minNow = minuteOfDay();
  for (const k in timers) {
    const t = timers[k];
    const slot = t ? byDay.get(t.day) : undefined;
    if (t && slot) slot.a.push(liveBlock(t, minNow));
  }
  const P: Record<string, number> = {}, A: Record<string, number> = {};
  let plan = 0, act = 0, match = 0;
  for (const { p, a } of byDay.values()) {
    for (const pl of p) {
      const dur = pl.end - pl.start;
      P[pl.act] = (P[pl.act] ?? 0) + dur;
      plan += dur;
      for (const ac of a) if (ac.act === pl.act) match += ov(pl.start, pl.end, ac.start, ac.end);
    }
    for (const ac of a) {
      const dur = ac.end - ac.start;
      A[ac.act] = (A[ac.act] ?? 0) + dur;
      act += dur;
    }
  }
  return { P, A, plan, act, match };
};

/** Match minutes for a single activity over `days` (single pass). */
export const ovAct = (blocks: Block[], timers: Record<string, Timer>, days: string[], actId: string): number => {
  const byDay = new Map<string, { p: Block[]; a: Block[] }>();
  for (const d of days) byDay.set(d, { p: [], a: [] });
  for (const b of blocks) {
    if (b.act !== actId) continue;
    const slot = byDay.get(b.day);
    if (slot) (b.track === 'plan' ? slot.p : slot.a).push(b);
  }
  const minNow = minuteOfDay();
  for (const k in timers) {
    const t = timers[k];
    const slot = t ? byDay.get(t.day) : undefined;
    if (t && slot) slot.a.push(liveBlock(t, minNow));
  }
  let m = 0;
  for (const { p, a } of byDay.values())
    for (const pl of p) for (const ac of a) m += ov(pl.start, pl.end, ac.start, ac.end);
  return m;
};

/** Per-day totals for calendar dots: {pm, am, P, A}. */
export const calInfo = (
  blocks: Block[]
): Record<string, { pm: number; am: number; P: Record<string, number>; A: Record<string, number> }> => {
  const map: Record<string, { pm: number; am: number; P: Record<string, number>; A: Record<string, number> }> = {};
  for (const b of blocks) {
    const o = map[b.day] ?? (map[b.day] = { pm: 0, am: 0, P: {}, A: {} });
    const dur = b.end - b.start;
    if (b.track === 'plan') {
      o.pm += dur;
      o.P[b.act] = (o.P[b.act] ?? 0) + dur;
    } else {
      o.am += dur;
      o.A[b.act] = (o.A[b.act] ?? 0) + dur;
    }
  }
  return map;
};

/** Id of the activity with the largest total in the map, or null. */
export const domC = (M: Record<string, number>): string | null => {
  let best: string | null = null, v = 0;
  for (const k in M) if (M[k] !== undefined && M[k] > v) { v = M[k]; best = k; }
  return best;
};

export const adherence = (st: StatsResult): DonutItem[] => [
  { l: 'On plan', v: st.match, c: 'var(--good)' },
  { l: 'Missed', v: Math.max(0, st.plan - st.match), c: 'var(--bad)' },
  { l: 'Unplanned', v: Math.max(0, st.act - st.match), c: 'var(--grey)' }
];

/** Days of the selected report period. */
export const periodDays = (blocks: Block[], p: Period): string[] => {
  if (p.t === 'day') return [p.day];
  if (p.t === 'week') {
    const s = weekStartOf(p.day);
    return daysBetween(s, shift(s, 6));
  }
  if (p.t === 'month') return daysBetween(`${p.y}-${pad(p.m + 1)}-01`, dkey(new Date(p.y, p.m + 1, 0)));
  if (p.t === 'year') return daysBetween(`${p.y}-01-01`, `${p.y}-12-31`);
  if (p.t === 'range') return lastDays(TODAY(), p.n);
  if (p.t === 'custom') return daysBetween(p.start, p.end);
  const ds = [...new Set(blocks.map(b => b.day))].sort();
  const first = ds[0];
  return first && ds.length ? daysBetween(first, ds[ds.length - 1] ?? first) : [];
};

/** True when the whole period lies after today (nothing can be logged there yet). */
export const periodIsFuture = (p: Period): boolean => {
  if (p.t === 'day') return p.day > TODAY();
  if (p.t === 'week') return weekStartOf(p.day) > TODAY();
  if (p.t === 'month') return `${p.y}-${pad(p.m + 1)}-01` > TODAY();
  if (p.t === 'year') return `${p.y}-01-01` > TODAY();
  return false; // ranges, custom spans and all-time are never purely future
};

/* ---------- goals (pure) ---------- */

/** Copy of a goal without its subcategory reference. */
export const dropGoalSub = (g: Goal): Goal => ({
  id: g.id, n: g.n, i: g.i, c: g.c, act: g.act, period: g.period, limit: g.limit
});

/** The Report period matching a goals list selection. */
export const goalPeriod = (sel: GoalSel, period: GoalPeriod): Period =>
  period === 'day' ? { t: 'day', day: sel.day }
  : period === 'week' ? { t: 'week', day: sel.week }
  : period === 'month' ? { t: 'month', y: sel.month.y, m: sel.month.m }
  : { t: 'year', y: sel.year };

/** Days of the period selected in a goals list. */
export const goalRange = (sel: GoalSel, period: GoalPeriod): string[] =>
  periodDays([], goalPeriod(sel, period));

/**
 * Minutes logged for a goal's target over `days`: actual entries only,
 * including live recordings. `act: null` tracks every category; a sub
 * goal ignores live recordings because they carry no subcategory yet.
 */
export const goalLogged = (
  blocks: Block[],
  timers: Record<string, Timer>,
  days: string[],
  g: Goal
): number => {
  const set = new Set(days);
  let m = 0;
  for (const b of blocks) {
    if (b.track !== 'actual' || !set.has(b.day)) continue;
    if (g.act !== null && b.act !== g.act) continue;
    if (g.sub && b.sub !== g.sub) continue;
    m += b.end - b.start;
  }
  if (g.sub) return m;
  const minNow = minuteOfDay();
  for (const k in timers) {
    const t = timers[k];
    if (!t || !set.has(t.day)) continue;
    if (g.act !== null && t.act !== g.act) continue;
    const lb = liveBlock(t, minNow);
    m += lb.end - lb.start;
  }
  return m;
};

/** Progress of one goal against its selected period. */
export interface GoalProgress {
  /** Minutes logged so far. */
  logged: number;
  /** Limit in minutes. */
  limit: number;
  /** logged/limit capped at 1 — the bar fill. */
  fill: number;
  /** Fraction of the period already elapsed, or null outside the current period. */
  tick: number | null;
  /** Logged more than the limit allows. */
  over: boolean;
}

export const goalProgress = (
  g: Goal,
  sel: GoalSel,
  blocks: Block[],
  timers: Record<string, Timer>
): GoalProgress => {
  const days = goalRange(sel, g.period);
  const logged = goalLogged(blocks, timers, days, g);
  const limit = Math.round(g.limit * 60);
  const idx = days.indexOf(TODAY());
  const tick = idx >= 0 ? (idx + minuteOfDay() / 1440) / days.length : null;
  return {
    logged,
    limit,
    fill: limit > 0 ? Math.min(1, logged / limit) : 0,
    tick,
    over: logged > limit
  };
};

/* ---------- category helpers (pure) ---------- */

/** Copy of a block without its subcategory reference. */
const dropSub = (b: Block): Block => {
  const out: Block = { id: b.id, track: b.track, day: b.day, start: b.start, end: b.end, act: b.act };
  if (b.name) out.name = b.name;
  if (b.status) out.status = b.status;
  if (b.live) out.live = b.live;
  return out;
};

/** Entries referencing a category, or one of its subcategories. */
export const countEntries = (blocks: Block[], actId: string, subId?: string | null): number =>
  blocks.filter(b => b.act === actId && (subId ? b.sub === subId : true)).length;

/**
 * A trashed category's entries are re-pointed to the Uncategorised stub;
 * their subcategory links are dropped too. Pure: returns a new array.
 */
export const trashToUncat = (blocks: Block[], actId: string): Block[] =>
  blocks.map(b => (b.act === actId ? { ...dropSub(b), act: UNCAT } : b));

/** A trashed subcategory's entries keep their parent but lose the sub link. */
export const clearSubEntries = (blocks: Block[], subId: string): Block[] =>
  blocks.map(b => (b.sub === subId ? dropSub(b) : b));

/** Moving a subcategory to another parent rewrites `act` on its entries. */
export const moveSubEntries = (blocks: Block[], subId: string, fromAct: string, toAct: string): Block[] =>
  blocks.map(b => (b.sub === subId && b.act === fromAct ? { ...b, act: toAct } : b));

/**
 * Drop-reorder: move item `id` onto the position of `target`.
 * Returns a new array, or null when the drop is a no-op.
 */
export const reorderActs = <T extends { id: string }>(items: T[], id: string, target: string): T[] | null => {
  const from = items.findIndex(x => x.id === id);
  const to = items.findIndex(x => x.id === target);
  if (from < 0 || to < 0 || from === to) return null;
  const out = [...items];
  const [moved] = out.splice(from, 1);
  if (moved) out.splice(to, 0, moved);
  return out;
};
