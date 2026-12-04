import { beforeEach, describe, expect, it, vi } from 'vitest';

/* tiny timer helpers over vitest's fake timers */
function viUseTimers(fn: () => void): void {
  vi.useFakeTimers();
  try { fn(); } finally { vi.useRealTimers(); }
}
function viAdvance(ms: number): void {
  vi.advanceTimersByTime(ms);
}
import {
  flushSave,
  loadData,
  makeBackup,
  parseBackup,
  SKEY,
  LEGACY_KEY,
  saveData,
  scheduleSave,
  validate,
  DataError
} from '../src/storage';
import { state } from '../src/state';
import type { AppData } from '../src/types';

const data = (over: Partial<AppData> = {}): AppData => ({
  schemaVersion: 3,
  acts: [{ id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] }],
  blocks: [{ id: 'b1', track: 'plan', day: '2026-01-05', start: 480, end: 540, act: 'work' }],
  notes: { '2026-01-05': 'ok' },
  closed: { '2026-01-05': true },
  goals: { work: 3 },
  timers: {},
  pomodoro: null,
  period: { t: 'week', day: '2026-01-05' },
  rmode: 'breakdown',
  ...over
});

beforeEach(() => {
  localStorage.clear();
});

describe('saveData / loadData roundtrip', () => {
  it('restores exactly what was saved', () => {
    const d = data();
    expect(saveData(d)).toBe(true);
    const res = loadData();
    expect(res.error).toBeNull();
    expect(res.data).toEqual(d);
  });

  it('returns null data on an empty store', () => {
    const res = loadData();
    expect(res.data).toBeNull();
    expect(res.error).toBeNull();
  });
});

describe('legacy doubleDay_v1 migration', () => {
  it('picks up the old flat payload when the new key is absent', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({
      acts: data().acts,
      blocks: data().blocks,
      notes: {},
      closed: {},
      goals: {},
      timer: null,
      timerAct: 'work'
    }));
    const res = loadData();
    expect(res.error).toBeNull();
    expect(res.data?.blocks).toHaveLength(1);
    expect(res.data?.schemaVersion).toBe(3);
  });

  it('prefers the new key over the legacy key', () => {
    saveData(data({ notes: { '2026-01-05': 'new' } }));
    localStorage.setItem(LEGACY_KEY, JSON.stringify(data({ notes: { '2026-01-05': 'old' } })));
    expect(loadData().data?.notes['2026-01-05']).toBe('new');
  });
});

describe('validation', () => {
  it('rejects corrupted data without touching storage', () => {
    localStorage.setItem(SKEY, JSON.stringify({ schemaVersion: 2, acts: 'oops', blocks: [] }));
    const before = localStorage.getItem(SKEY);
    const res = loadData();
    expect(res.data).toBeNull();
    expect(res.error).toMatch(/acts/);
    expect(localStorage.getItem(SKEY)).toBe(before);
  });

  it('rejects unknown schemaVersion', () => {
    expect(() => validate({ schemaVersion: 99, acts: [], blocks: [] })).toThrow(DataError);
  });

  it('migrates schemaVersion 2: archives default to false and version bumps', () => {
    const v2 = {
      schemaVersion: 2,
      acts: [
        { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', subs: [{ id: 's1', n: 'Deep', i: 'code' }] },
        { id: 'old', n: 'Old', c: '#8E96A3', i: 'star', arch: true, subs: [] }
      ],
      blocks: [],
      notes: {},
      closed: {},
      goals: {},
      timers: {},
      pomodoro: null,
      period: { t: 'week', day: '2026-01-05' },
      rmode: 'breakdown'
    };
    const res = validate(v2);
    expect(res.schemaVersion).toBe(3);
    expect(res.acts[0]?.arch).toBe(false);
    expect(res.acts[0]?.subs[0]?.arch).toBe(false);
    expect(res.acts[1]?.arch).toBe(true);
  });

  it('rejects bad block ranges and dates', () => {
    const bad = (b: unknown): AppData => data({ blocks: b as AppData['blocks'] });
    expect(() => validate(bad([{ id: 'x', track: 'plan', day: '2026-13-01', start: 0, end: 10, act: 'work' }]))).toThrow(DataError);
    expect(() => validate(bad([{ id: 'x', track: 'plan', day: '2026-01-01', start: 600, end: 600, act: 'work' }]))).toThrow(DataError);
    expect(() => validate(bad([{ id: 'x', track: 'banana', day: '2026-01-01', start: 0, end: 10, act: 'work' }]))).toThrow(DataError);
  });

  it('accepts the legacy payload without schemaVersion', () => {
    const legacy = data();
    delete (legacy as Partial<AppData>).schemaVersion;
    expect(() => validate(legacy)).not.toThrow();
  });

  it('dedupes blocks that share an id, keeping the newest write', () => {
    const b1 = { id: 'b1', track: 'plan' as const, day: '2026-01-05', start: 480, end: 540, act: 'work' };
    const b2 = { id: 'x', track: 'actual' as const, day: '2026-01-05', start: 600, end: 660, act: 'work' };
    const b1Edited = { ...b1, name: 'Deep work' };
    const res = validate(data({ blocks: [b1, b2, b1Edited] }));
    expect(res.blocks).toHaveLength(2);
    expect(res.blocks.find(b => b.id === 'b1')?.name).toBe('Deep work');
    expect(res.blocks.find(b => b.id === 'x')).toBeDefined();
  });

  it('defaults a missing period to the current week (legacy payloads)', () => {
    const legacy = data();
    delete (legacy as Partial<AppData>).period;
    const res = validate(legacy);
    expect(res.period.t).toBe('week');
  });

  it('memorizes the chosen report period and mode', () => {
    const chosen = data({ period: { t: 'month', y: 2026, m: 6 }, rmode: 'compare' });
    saveData(chosen);
    const res = loadData();
    expect(res.data?.period).toEqual({ t: 'month', y: 2026, m: 6 });
    expect(res.data?.rmode).toBe('compare');
  });

  it('rejects malformed period values without touching storage', () => {
    localStorage.setItem(SKEY, JSON.stringify(data({ period: { t: 'banana' } as unknown as AppData['period'] })));
    const before = localStorage.getItem(SKEY);
    const res = loadData();
    expect(res.data).toBeNull();
    expect(res.error).toMatch(/period/);
    expect(localStorage.getItem(SKEY)).toBe(before);
  });
});

describe('backups', () => {
  it('parses the current nested format', () => {
    const file = makeBackup(state);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.blocks).toEqual(state.blocks);
  });

  it('parses the legacy flat format from the old app', () => {
    const flat = {
      app: 'double-day',
      exportedAt: '2026-01-01T00:00:00.000Z',
      acts: data().acts,
      blocks: data().blocks,
      notes: {},
      closed: {},
      goals: {}
    };
    const parsed = parseBackup(JSON.stringify(flat));
    expect(parsed.acts).toHaveLength(1);
    expect(parsed.blocks[0]?.id).toBe('b1');
  });

  it('rejects foreign or broken files', () => {
    expect(() => parseBackup('{"app":"other"}')).toThrow(DataError);
    expect(() => parseBackup('not json')).toThrow(DataError);
    expect(() => parseBackup('{"app":"double-day","data":{"acts":"nope"}}')).toThrow(DataError);
  });
});

describe('debounced save', () => {
  it('flushSave writes immediately', () => {
    flushSave(data({ rmode: 'compare' }));
    expect(loadData().data?.rmode).toBe('compare');
  });

  it('scheduleSave writes after the debounce window', () => {
    viUseTimers(() => {
      scheduleSave(data({ rmode: 'compare' }));
      expect(loadData().data?.rmode).not.toBe('compare');
      viAdvance(1000);
      expect(loadData().data?.rmode).toBe('compare');
    });
  });
});

describe('per-activity timers', () => {
  it('saves and restores parallel recordings', () => {
    const timers = {
      work: { act: 'work', day: '2026-01-05', startMin: 600, startTs: 1 },
      study: { act: 'study', day: '2026-01-05', startMin: 610, startTs: 2 }
    };
    saveData(data({ timers }));
    const res = loadData();
    expect(res.data?.timers).toEqual(timers);
  });

  it('migrates the legacy single timer into timers', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify({
      acts: data().acts,
      blocks: [],
      notes: {},
      closed: {},
      goals: {},
      timer: { act: 'work', day: '2026-01-05', startMin: 600, startTs: 1 },
      timerAct: 'work'
    }));
    const res = loadData();
    expect(res.error).toBeNull();
    expect(res.data?.timers).toEqual({ work: { act: 'work', day: '2026-01-05', startMin: 600, startTs: 1 } });
  });

  it('round-trips a running pomodoro', () => {
    const pomodoro = { act: 'work', day: '2026-01-05', mode: 'focus' as const, durationMin: 25, endTs: 123 };
    saveData(data({ pomodoro }));
    expect(loadData().data?.pomodoro).toEqual(pomodoro);
  });

  it('rejects malformed pomodoro without touching storage', () => {
    localStorage.setItem(SKEY, JSON.stringify(data({ pomodoro: { act: 'x' } as unknown as AppData['pomodoro'] })));
    const before = localStorage.getItem(SKEY);
    const res = loadData();
    expect(res.data).toBeNull();
    expect(res.error).toMatch(/pomodoro/);
    expect(localStorage.getItem(SKEY)).toBe(before);
  });
});
