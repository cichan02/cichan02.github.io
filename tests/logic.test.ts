import { describe, expect, it } from 'vitest';
import { daysBetween, fmt, parseKey, shift, toMin, weekStartOf, lastDays, hm } from '../src/dates';
import { getBlocks, liveBlock, mkBlock, periodDays, place, stats, countEntries, trashToUncat, clearSubEntries, moveSubEntries } from '../src/logic';
import { icon, iconKeys, splitIcon, joinIcon } from '../src/icons';
import { D0 } from '../src/constants';
import type { Block, Period } from '../src/types';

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

describe('icon packs', () => {
  it('splitIcon/joinIcon round-trip both packs', () => {
    expect(splitIcon('work')).toEqual({ pack: 'line', key: 'work' });
    expect(splitIcon('full:work')).toEqual({ pack: 'full', key: 'work' });
    expect(joinIcon('line', 'work')).toBe('work');
    expect(joinIcon('full', 'work')).toBe('full:work');
  });

  it('renders the Modern Full pack as filled glyphs', () => {
    const line = icon('star');
    const full = icon('full:star');
    expect(line).toContain('fill="none" stroke="currentColor"');
    expect(full).toContain('fill="currentColor"');
    expect(full).not.toContain('stroke-width');
    // unknown keys fall back to the star glyph
    expect(icon('full:banana')).toBe(icon('full:star'));
    expect(icon('nope')).toBe(icon('star'));
  });

  it('both packs expose the same keys', () => {
    // every line key must have its own glyph in the full pack (star is the fallback itself)
    expect(iconKeys().length).toBeGreaterThanOrEqual(15);
    for (const k of iconKeys()) {
      if (k === 'star') continue;
      expect(icon(`full:${k}`)).not.toBe(icon('full:star'));
    expect(splitIcon(`full:${k}`).key).toBe(k);
    }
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
});
