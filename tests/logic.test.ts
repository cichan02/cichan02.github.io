import { describe, expect, it, vi } from 'vitest';
import { daysBetween, fmt, parseKey, shift, toMin, weekStartOf, lastDays, hm, TODAY } from '../src/dates';
import { getBlocks, liveBlock, mkBlock, periodDays, place, stats, countEntries, trashToUncat, clearSubEntries, moveSubEntries, reorderActs, goalLogged, goalPlanned, goalProgress, goalRange, periodIsFuture } from '../src/logic';
import { icon, iconKeys } from '../src/icons';
import { D0 } from '../src/constants';
import type { Block, Goal, GoalSel, Period } from '../src/types';

const blk = (over: Partial<Block> & Pick<Block, 'id' | 'track' | 'day' | 'start' | 'end' | 'act'>): Block => over;

const PLAN = (id: string, start: number, end: number, act = 'work', day = '2026-01-05'): Block =>
  blk({ id, track: 'plan', day, start, end, act });

const ACTUAL = (id: string, start: number, end: number, act = 'work', day = '2026-01-05'): Block =>
  blk({ id, track: 'actual', day, start, end, act });

describe('place()', () => {
  it('appends without touching non-overlapping blocks', () => {
    const a = PLAN('a', 480, 540);
    const b = PLAN('b', 600, 660);
    const out = place([a], b);
    expect(out).toHaveLength(2);
    expect(out.map(x => x.id)).toEqual(['a', 'b']);
  });

  it('trims an existing block that starts before the new one', () => {
    const a = PLAN('a', 480, 600);
    const b = PLAN('b', 540, 660);
    const out = place([a], b);
    const trimmed = out.find(x => x.id === 'a');
    expect(trimmed?.end).toBe(540);
    expect(out.find(x => x.id === 'b')).toBeDefined();
  });

  it('splits an existing block into two around the new one', () => {
    const a = PLAN('a', 480, 720);
    const b = PLAN('b', 540, 600);
    const out = place([a], b);
    const keep = out.find(x => x.id === 'a');
    const cut = out.find(x => x.id !== 'a' && x.id !== 'b');
    expect(keep?.end).toBe(540);
    expect(cut?.start).toBe(600);
    expect(cut?.end).toBe(720);
  });

  it('replaces a block fully covered by the new one', () => {
    const a = PLAN('a', 500, 560);
    const b = PLAN('b', 480, 660);
    const out = place([a], b);
    expect(out.map(x => x.id)).toEqual(['b']);
  });

  it('replaces instead of duplicating when the id matches (edit flow)', () => {
    const a = PLAN('a', 480, 600);
    const edited = { ...a, name: 'Deep work' };
    const out = place([a], edited);
    expect(out).toHaveLength(1);
    expect(out[0]?.id).toBe('a');
    expect(out[0]?.name).toBe('Deep work');
  });

  it('keeps overlaps on another day, track or touching edges', () => {
    const otherDay = PLAN('d', 480, 600, 'work', '2026-01-06');
    const otherTrack = ACTUAL('t', 480, 600);
    const touching = PLAN('x', 420, 480);
    const b = PLAN('b', 480, 600);
    const out = place([otherDay, otherTrack, touching], b);
    expect(out).toHaveLength(4);
    expect(out.filter(x => x.id !== 'b')).toHaveLength(3);
  });

  it('does not mutate the input array', () => {
    const a = PLAN('a', 480, 600);
    const snapshot = a.end;
    place([a], PLAN('b', 540, 660));
    expect(a.end).toEqual(snapshot);
  });
});

describe('mkBlock()', () => {
  it('omits optional fields when not provided', () => {
    const b = mkBlock({ track: 'plan', day: '2026-01-05', start: 480, end: 540, act: 'work' });
    expect('sub' in b).toBe(false);
    expect('name' in b).toBe(false);
    expect(b.id).not.toBe('');
  });

  it('keeps a provided id (edit flow)', () => {
    const b = mkBlock({ id: 'fixed', track: 'actual', day: '2026-01-05', start: 480, end: 540, act: 'work' }, { name: 'Deep work' });
    expect(b.id).toBe('fixed');
    expect(b.name).toBe('Deep work');
  });
});

describe('stats()', () => {
  it('matches plan with actual per activity and sums totals', () => {
    const blocks = [
      PLAN('p1', 480, 600, 'work'),       // 2 h planned work
      PLAN('p2', 720, 780, 'study'),      // 1 h planned study
      ACTUAL('a1', 480, 540, 'work'),     // 1 h actual work on plan
      ACTUAL('a2', 600, 660, 'other'),    // unplanned
      ACTUAL('a3', 720, 720, 'study')     // zero length, ignored by overlap
    ];
    const st = stats(blocks, {}, ['2026-01-05']);
    expect(st.P['work']).toBe(120);
    expect(st.P['study']).toBe(60);
    expect(st.A['work']).toBe(60);
    expect(st.A['other']).toBe(60);
    expect(st.plan).toBe(180);
    expect(st.act).toBe(120);
    expect(st.match).toBe(60); // 480..540 overlaps p1
    expect(st.M['work']).toBe(60);
    expect(st.M['study']).toBe(0); // zero-length overlap still counts as a pair
    expect(st.M['other']).toBeUndefined();
  });

  it('counts overlap only within the same activity', () => {
    const blocks = [
      PLAN('p1', 480, 600, 'work'),
      ACTUAL('a1', 480, 600, 'study')
    ];
    const st = stats(blocks, {}, ['2026-01-05']);
    expect(st.match).toBe(0);
    expect(st.plan).toBe(120);
    expect(st.act).toBe(120);
  });
});

describe('liveBlock() and getBlocks()', () => {
  const timer = { act: 'work', day: '2026-01-05', startMin: 615, startTs: Date.now() };

  it('snaps live block to 10-minute grid and clamps to the day', () => {
    const lb = liveBlock(timer, 647);
    expect(lb.start).toBe(610);
    expect(lb.end).toBe(650);
    expect(lb.live).toBe(true);
  });

  it('live blocks are only included in the actual track of their day', () => {
    const timers = { work: timer };
    expect(getBlocks([], '2026-01-05', 'plan', timers)).toHaveLength(0);
    expect(getBlocks([], '2026-01-05', 'actual', timers)).toHaveLength(1);
    expect(getBlocks([], '2026-01-06', 'actual', timers)).toHaveLength(0);
  });

  it('parallel recordings each produce their own live block', () => {
    const timers = {
      work: { act: 'work', day: '2026-01-05', startMin: 615, startTs: Date.now() },
      study: { act: 'study', day: '2026-01-05', startMin: 620, startTs: Date.now() }
    };
    expect(getBlocks([], '2026-01-05', 'actual', timers)).toHaveLength(2);
  });
});

describe('dates', () => {
  it('week starts on Monday', () => {
    expect(weekStartOf('2026-01-04')).toBe('2025-12-29'); // Sunday
    expect(weekStartOf('2026-01-05')).toBe('2026-01-05'); // Monday
    expect(weekStartOf('2026-01-11')).toBe('2026-01-05'); // Saturday->Sunday edge? 2026-01-11 is Sunday
  });

  it('daysBetween is inclusive of both ends', () => {
    expect(daysBetween('2026-01-30', '2026-02-02')).toEqual(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02']);
    expect(daysBetween('2026-02-02', '2026-01-30')).toEqual([]);
  });

  it('shift crosses month and year boundaries', () => {
    expect(shift('2026-01-31', 1)).toBe('2026-02-01');
    expect(shift('2025-12-31', 1)).toBe('2026-01-01');
    expect(shift('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('lastDays returns n days ending at `end`', () => {
    expect(lastDays('2026-01-07', 7)[0]).toBe('2026-01-01');
    expect(lastDays('2026-01-07', 7)).toHaveLength(7);
  });

  it('round-trips time strings and durations', () => {
    expect(toMin('06:00')).toBe(D0);
    expect(fmt(375)).toBe('06:15');
    expect(hm(90)).toBe('1 h 30 m');
    expect(hm(45)).toBe('45 m');
  });

  it('parseKey is DST-safe (noon)', () => {
    const d = parseKey('2026-01-05');
    expect(d.getHours()).toBe(12);
  });
});

describe('periodDays()', () => {
  const blocks: Block[] = [
    PLAN('p1', 480, 540, 'work', '2025-06-15')
  ];

  it('month period covers the whole month', () => {
    const p: Period = { t: 'month', y: 2026, m: 1 };
    const days = periodDays(blocks, p);
    expect(days).toHaveLength(28); // February 2026
    expect(days[0]).toBe('2026-02-01');
  });

  it('week period covers 7 days', () => {
    const days = periodDays(blocks, { t: 'week', day: '2026-01-07' });
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-01-05');
  });

  it('all period spans from first to last entry day', () => {
    const days = periodDays(blocks, { t: 'all' });
    expect(days[0]).toBe('2025-06-15');
  });

  it('range period uses last n days from today', () => {
    const days = periodDays([], { t: 'range', n: 3 });
    expect(days).toHaveLength(3);
  });
});

describe('icons (Modern Full pack)', () => {
  it('renders every category icon as a filled glyph', () => {
    for (const k of iconKeys()) {
      const svg = icon(k);
      expect(svg).toContain('fill="currentColor"');
      expect(svg).not.toContain('fill="none" stroke-width="2"');
    }
    // unknown keys fall back to the star glyph
    expect(icon('banana')).toBe(icon('star'));
  });

  it('tolerates "full:" prefixed values from the earlier pack experiment', () => {
    expect(icon('full:work')).toBe(icon('work'));
  });
});

describe('category helpers', () => {
  it('countEntries counts category entries, optionally per subcategory', () => {
    const blocks = [
      PLAN('p1', 480, 540, 'work'),
      ACTUAL('a1', 480, 540, 'work'),
      blk({ id: 'p2', track: 'plan', day: '2026-01-05', start: 600, end: 660, act: 'work', sub: 's1' }),
      PLAN('p3', 720, 780, 'study')
    ];
    expect(countEntries(blocks, 'work')).toBe(3);
    expect(countEntries(blocks, 'work', 's1')).toBe(1);
    expect(countEntries(blocks, 'rest')).toBe(0);
  });

  it('trashToUncat re-points entries to Uncategorised and drops sub links', () => {
    const blocks = [
      PLAN('p1', 480, 540, 'work'),
      blk({ id: 'p2', track: 'plan', day: '2026-01-05', start: 600, end: 660, act: 'work', sub: 's1', name: 'Deep', status: 'done' }),
      PLAN('p3', 720, 780, 'study')
    ];
    const out = trashToUncat(blocks, 'work');
    expect(out).toHaveLength(3);
    const moved = out.filter(b => b.act === 'uncat');
    expect(moved).toHaveLength(2);
    expect(moved.every(b => b.sub === undefined)).toBe(true);
    expect(moved.find(b => b.id === 'p2')?.name).toBe('Deep');
    expect(moved.find(b => b.id === 'p2')?.status).toBe('done');
    expect(out.find(b => b.id === 'p3')?.act).toBe('study');
    // pure: input untouched
    expect(blocks[0]?.act).toBe('work');
  });

  it('clearSubEntries keeps the parent but loses the sub link', () => {
    const blocks = [
      blk({ id: 'p1', track: 'plan', day: '2026-01-05', start: 480, end: 540, act: 'work', sub: 's1' }),
      PLAN('p2', 600, 660, 'work')
    ];
    const out = clearSubEntries(blocks, 's1');
    expect(out[0]?.act).toBe('work');
    expect(out[0]?.sub).toBeUndefined();
    expect(out[1]?.sub).toBeUndefined();
  });

  it('moveSubEntries rewrites the parent on the moved sub\'s entries', () => {
    const blocks = [
      blk({ id: 'p1', track: 'plan', day: '2026-01-05', start: 480, end: 540, act: 'work', sub: 's1' }),
      blk({ id: 'p2', track: 'actual', day: '2026-01-06', start: 600, end: 660, act: 'work', sub: 's1' }),
      blk({ id: 'p3', track: 'plan', day: '2026-01-05', start: 720, end: 780, act: 'food', sub: 's1' })
    ];
    const out = moveSubEntries(blocks, 's1', 'work', 'food');
    expect(out.find(b => b.id === 'p1')?.act).toBe('food');
    expect(out.find(b => b.id === 'p2')?.act).toBe('food');
    expect(out.find(b => b.id === 'p3')?.act).toBe('food'); // other parents untouched
  });

  it('reorderActs moves a dropped category onto the target position', () => {
    const acts = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    // drag first onto last → lands after target
    expect(reorderActs(acts, 'a', 'c')?.map(x => x.id)).toEqual(['b', 'c', 'a']);
    // drag last onto first → lands before target
    expect(reorderActs(acts, 'c', 'a')?.map(x => x.id)).toEqual(['c', 'a', 'b']);
    // no-ops return null and leave input untouched
    expect(reorderActs(acts, 'a', 'a')).toBeNull();
    expect(reorderActs(acts, 'x', 'a')).toBeNull();
    expect(acts.map(x => x.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('periodIsFuture', () => {
  const d = (n: number): string => shift(TODAY(), n);
  it('flags periods that start after today', () => {
    expect(periodIsFuture({ t: 'day', day: d(1) })).toBe(true);
    expect(periodIsFuture({ t: 'day', day: TODAY() })).toBe(false);
    expect(periodIsFuture({ t: 'week', day: shift(weekStartOf(TODAY()), 7) })).toBe(true);
    expect(periodIsFuture({ t: 'week', day: TODAY() })).toBe(false);
    expect(periodIsFuture({ t: 'month', y: 9999, m: 0 })).toBe(true);
    expect(periodIsFuture({ t: 'year', y: 9999 })).toBe(true);
    // ranges, custom spans and all-time are never purely future
    expect(periodIsFuture({ t: 'range', n: 7 })).toBe(false);
    expect(periodIsFuture({ t: 'custom', start: d(1), end: d(9) })).toBe(false);
    expect(periodIsFuture({ t: 'all' })).toBe(false);
  });
});

describe('goals', () => {
  const goal = (over: Partial<Goal> = {}): Goal =>
    ({ id: 'g1', n: 'Deep work', i: 'target', c: '#3B7BF6', act: 'work', period: 'week', limit: 4, ...over });

  // 2026-01-05 is a Monday
  const SEL: GoalSel = { day: '2026-01-05', week: '2026-01-05', month: { y: 2026, m: 0 }, year: 2026 };

  it('goalRange covers day, week, month and year', () => {
    expect(goalRange(SEL, 'day')).toEqual(['2026-01-05']);
    expect(goalRange(SEL, 'week')).toEqual(['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11']);
    expect(goalRange(SEL, 'month')).toHaveLength(31);
    expect(goalRange(SEL, 'month')[0]).toBe('2026-01-01');
    expect(goalRange(SEL, 'year')).toHaveLength(365);
  });

  it('goalLogged sums actual minutes for all, category and sub targets', () => {
    const blocks = [
      ACTUAL('a1', 480, 540, 'work'),                    // 60 in-range work
      ACTUAL('a2', 600, 660, 'work', '2026-01-06'),      // 60 in-range work, next day
      PLAN('p1', 480, 600, 'work'),                      // plan never counts
      ACTUAL('a3', 700, 760, 'other')                    // other category
    ];
    const days = ['2026-01-05', '2026-01-06'];
    expect(goalLogged(blocks, {}, days, goal())).toBe(120);
    expect(goalLogged(blocks, {}, days, goal({ act: null }))).toBe(180);
    expect(goalLogged(blocks, {}, days, goal({ act: 'other' }))).toBe(60);
    const withSub = [...blocks, blk({ id: 'a4', track: 'actual', day: '2026-01-05', start: 480, end: 530, act: 'work', sub: 's1' })];
    expect(goalLogged(withSub, {}, days, goal({ sub: 's1' }))).toBe(50);
    expect(goalLogged(withSub, {}, days, goal({ sub: 's2' }))).toBe(0);
  });

  it('goalLogged counts a live recording, except for sub goals', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 5, 12, 0)); // 12:00 → live 600..720 = 120 min
      const timers = { work: { act: 'work', day: '2026-01-05', startMin: 600, startTs: 1 } };
      expect(goalLogged([], timers, ['2026-01-05'], goal())).toBe(120);
      expect(goalLogged([], timers, ['2026-01-05'], goal({ act: null }))).toBe(120);
      expect(goalLogged([], timers, ['2026-01-05'], goal({ act: 'other' }))).toBe(0);
      expect(goalLogged([], timers, ['2026-01-05'], goal({ sub: 's1' }))).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('goalPlanned sums plan minutes, skipped included, and ignores actual and other days', () => {
    const blocks = [
      PLAN('p1', 480, 600, 'work'),                      // 120 in-range planned work
      PLAN('p2', 720, 780, 'work', '2026-01-06'),        // 60 more, next day
      { ...PLAN('p3', 840, 900, 'work'), status: 'skipped' as const }, // 60, skipped but still planned
      PLAN('p4', 960, 1020, 'other'),                    // other category
      ACTUAL('a1', 480, 600, 'work')                     // actual never counts
    ];
    const days = ['2026-01-05', '2026-01-06'];
    expect(goalPlanned(blocks, days, goal())).toBe(240);
    expect(goalPlanned(blocks, days, goal({ act: 'other' }))).toBe(60);
    expect(goalPlanned(blocks, days, goal({ act: null }))).toBe(300);
    const withSub = [...blocks, blk({ id: 'p5', track: 'plan', day: '2026-01-05', start: 480, end: 530, act: 'work', sub: 's1' })];
    expect(goalPlanned(withSub, days, goal({ sub: 's1' }))).toBe(50);
  });

  it('goalProgress carries the planned minutes', () => {
    const blocks = [PLAN('p1', 480, 600, 'work'), ACTUAL('a1', 480, 540, 'work')];
    const pr = goalProgress(goal({ limit: 4 }), SEL, blocks, {});
    expect(pr.planned).toBe(120);
    expect(pr.logged).toBe(60);
  });

  it('goalProgress computes fill and over; tick only inside the current period', () => {
    const blocks = [ACTUAL('a1', 480, 720, 'work')]; // 240 min
    const pr = goalProgress(goal({ limit: 4 }), SEL, blocks, {});
    expect(pr.logged).toBe(240);
    expect(pr.limit).toBe(240);
    expect(pr.fill).toBe(1);
    expect(pr.over).toBe(false);
    expect(pr.tick).toBeNull(); // SEL periods are in January, real "today" is later
    const over = goalProgress(goal({ limit: 1 }), SEL, blocks, {});
    expect(over.over).toBe(true);
    expect(over.fill).toBe(1);
    const idle = goalProgress(goal({ limit: 4 }), SEL, [], {});
    expect(idle.fill).toBe(0);
    expect(idle.over).toBe(false);
  });

  it('tick marks the elapsed fraction of the current period', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 0, 5, 12, 0)); // half of the day is gone
      expect(goalProgress(goal({ period: 'day' }), SEL, [], {}).tick).toBeCloseTo(0.5);
      expect(goalProgress(goal(), SEL, [], {}).tick).toBeCloseTo(0.5 / 7); // week Jan 5–11
    } finally {
      vi.useRealTimers();
    }
  });
});
