import type { Activity, AppData, BackupFile, Block, Goal, Period, Pomodoro, State, SubActivity, Timer, Track } from './types';
import { TODAY } from './dates';

export const SKEY = 'doubleDay_v2';
export const LEGACY_KEY = 'doubleDay_v1';
export const SCHEMA_VERSION = 4;
/** Payload versions accepted by validate() and upgraded to SCHEMA_VERSION. */
const ACCEPTED_VERSIONS = [2, 3, 4];

/** Data that failed validation — callers must show an error, not overwrite storage. */
export class DataError extends Error {}

/* ---------- validation ---------- */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isDay = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  return (y ?? 0) > 1900 && (m ?? 0) >= 1 && (m ?? 0) <= 12 && (d ?? 0) >= 1 && (d ?? 0) <= 31;
};

/** Icon values from an earlier pack experiment are stored with a "full:" prefix. */
const normIcon = (v: string): string => (v.startsWith('full:') ? v.slice(5) : v);

function validateActivity(raw: unknown): Activity {
  if (!isObj(raw)) throw new DataError('Activity: expected an object');
  if (typeof raw.id !== 'string' || typeof raw.n !== 'string' ||
      typeof raw.c !== 'string' || typeof raw.i !== 'string') {
    throw new DataError('Activity: missing id/name/color/icon');
  }
  let subs: SubActivity[] = [];
  if (raw.subs !== undefined) {
    if (!Array.isArray(raw.subs)) throw new DataError('Activity.subs: expected an array');
    subs = raw.subs.map((s: unknown): SubActivity => {
      if (!isObj(s) || typeof s.id !== 'string' || typeof s.n !== 'string' || typeof s.i !== 'string') {
        throw new DataError('Sub: missing id/name/icon');
      }
      return { id: s.id, n: s.n, i: normIcon(s.i), arch: s.arch === true };
    });
  }
  return { id: raw.id, n: raw.n, c: raw.c, i: normIcon(raw.i), arch: raw.arch === true, subs };
}

function validateBlock(raw: unknown): Block {
  if (!isObj(raw)) throw new DataError('Block: expected an object');
  const { id, track, day, start, end, act } = raw;
  if (typeof id !== 'string') throw new DataError('Block.id: expected a string');
  if (track !== 'plan' && track !== 'actual') throw new DataError(`Block.track: unknown "${String(track)}"`);
  if (!isDay(day)) throw new DataError(`Block.day: bad date "${String(day)}"`);
  if (typeof start !== 'number' || typeof end !== 'number' || !Number.isFinite(start) || !Number.isFinite(end)) {
    throw new DataError('Block.start/end: expected numbers');
  }
  if (start < 0 || end > 1440 || start >= end) {
    throw new DataError(`Block ${id}: bad range ${start}..${end}`);
  }
  if (typeof act !== 'string') throw new DataError('Block.act: expected a string');
  const b: Block = { id, track: track as Track, day, start, end, act };
  if (typeof raw.sub === 'string') b.sub = raw.sub;
  if (typeof raw.name === 'string') b.name = raw.name;
  if (raw.status === 'done' || raw.status === 'skipped') b.status = raw.status;
  return b;
}

/** Older `place()` versions could duplicate a block on edit; keep the last write. */
function dedupeById(blocks: Block[]): Block[] {
  const seen = new Set<string>();
  const out: Block[] = [];
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i];
    if (!b || seen.has(b.id)) continue;
    seen.add(b.id);
    out.push(b);
  }
  return out.reverse();
}

function validateTimer(raw: unknown): Timer {
  if (!isObj(raw) || typeof raw.act !== 'string' || !isDay(raw.day) ||
      typeof raw.startMin !== 'number' || typeof raw.startTs !== 'number') {
    throw new DataError('Timer: invalid shape');
  }
  return { act: raw.act, day: raw.day, startMin: raw.startMin, startTs: raw.startTs };
}

/** Parallel recordings keyed by activity id; legacy single `timer` migrates in. */
function validateTimers(rawTimers: unknown, legacyTimer: unknown): Record<string, Timer> {
  const out: Record<string, Timer> = {};
  if (rawTimers !== undefined && rawTimers !== null) {
    if (!isObj(rawTimers)) throw new DataError('timers: expected an object');
    for (const k in rawTimers) {
      const t = validateTimer(rawTimers[k]);
      out[t.act] = t;
    }
  } else if (legacyTimer) {
    const t = validateTimer(legacyTimer);
    out[t.act] = t;
  }
  return out;
}

function validatePomodoro(raw: unknown): Pomodoro | null {  if (raw === null || raw === undefined) return null;
  if (!isObj(raw) || typeof raw.act !== 'string' || !isDay(raw.day) ||
      (raw.mode !== 'focus' && raw.mode !== 'break') ||
      typeof raw.durationMin !== 'number' || typeof raw.endTs !== 'number') {
    throw new DataError('pomodoro: invalid shape');
  }
  return {
    act: raw.act, day: raw.day, mode: raw.mode,
    durationMin: raw.durationMin, endTs: raw.endTs
  };
}

function validateGoal(raw: unknown): Goal {
  if (!isObj(raw)) throw new DataError('Goal: expected an object');
  if (typeof raw.id !== 'string' || typeof raw.n !== 'string' ||
      typeof raw.i !== 'string' || typeof raw.c !== 'string') {
    throw new DataError('Goal: missing id/name/color/icon');
  }
  if (raw.act !== null && raw.act !== undefined && typeof raw.act !== 'string') {
    throw new DataError('Goal.act: expected a string or null');
  }
  const period = raw.period;
  if (period !== 'day' && period !== 'week' && period !== 'month' && period !== 'year') {
    throw new DataError(`Goal.period: unknown "${String(period)}"`);
  }
  if (typeof raw.limit !== 'number' || !Number.isFinite(raw.limit) || raw.limit <= 0) {
    throw new DataError('Goal.limit: expected a positive number');
  }
  const act = typeof raw.act === 'string' ? raw.act : null;
  const g: Goal = { id: raw.id, n: raw.n, c: raw.c, i: normIcon(raw.i), act, period, limit: raw.limit };
  // A subcategory only makes sense together with its parent category.
  if (act !== null && typeof raw.sub === 'string') g.sub = raw.sub;
  return g;
}

/** Memorized Report period; absent in legacy payloads → weekly default. */
function validatePeriod(raw: unknown): Period {
  if (raw === undefined || raw === null) return { t: 'week', day: TODAY() };
  if (!isObj(raw)) throw new DataError('period: expected an object');
  switch (raw.t) {
    case 'day':
    case 'week':
      if (isDay(raw.day)) return raw.t === 'day' ? { t: 'day', day: raw.day } : { t: 'week', day: raw.day };
      break;
    case 'month':
      if (typeof raw.y === 'number' && typeof raw.m === 'number' && raw.m >= 0 && raw.m <= 11 && Number.isInteger(raw.y)) {
        return { t: 'month', y: raw.y, m: raw.m };
      }
      break;
    case 'year':
      if (typeof raw.y === 'number' && Number.isInteger(raw.y)) return { t: 'year', y: raw.y };
      break;
    case 'range':
      if (typeof raw.n === 'number' && Number.isFinite(raw.n) && raw.n > 0) return { t: 'range', n: raw.n };
      break;
    case 'custom':
      if (isDay(raw.start) && isDay(raw.end)) return { t: 'custom', start: raw.start, end: raw.end };
      break;
    case 'all':
      return { t: 'all' };
  }
  throw new DataError('period: invalid shape');
}

/**
 * Validate a parsed payload (schemaVersion 2 or 3, or legacy without one).
 * Older accepted payloads are upgraded in memory; throws DataError on any
 * structural problem so callers can refuse to overwrite the store.
 */
export function validate(raw: unknown): AppData {
  if (!isObj(raw)) throw new DataError('Not an object');
  if (raw.schemaVersion !== undefined && !ACCEPTED_VERSIONS.includes(raw.schemaVersion as number)) {
    throw new DataError(`Unsupported schemaVersion: ${String(raw.schemaVersion)}`);
  }
  if (!Array.isArray(raw.acts)) throw new DataError('acts: expected an array');
  if (!Array.isArray(raw.blocks)) throw new DataError('blocks: expected an array');
  const acts = raw.acts.map(validateActivity);
  const blocks = dedupeById(raw.blocks.map(validateBlock));
  const notes: Record<string, string> = {};
  if (raw.notes !== undefined) {
    if (!isObj(raw.notes)) throw new DataError('notes: expected an object');
    for (const k in raw.notes) {
      const v = raw.notes[k];
      if (typeof v !== 'string' || !isDay(k)) throw new DataError('notes: invalid entry');
      notes[k] = v;
    }
  }
  const closed: Record<string, boolean> = {};
  if (raw.closed !== undefined) {
    if (!isObj(raw.closed)) throw new DataError('closed: expected an object');
    for (const k in raw.closed) {
      if (typeof raw.closed[k] !== 'boolean' || !isDay(k)) throw new DataError('closed: invalid entry');
      closed[k] = raw.closed[k] as boolean;
    }
  }
  // Schema 4 stores goals as entities. Older payloads kept an unused
  // {actId: hours} map — it never had a UI, so migration drops it.
  let goals: Goal[] = [];
  if (raw.schemaVersion === 4) {
    if (!Array.isArray(raw.goals)) throw new DataError('goals: expected an array');
    goals = raw.goals.map(validateGoal);
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    acts,
    blocks,
    notes,
    closed,
    goals,
    timers: validateTimers(raw.timers, raw.timer),
    pomodoro: validatePomodoro(raw.pomodoro),
    period: validatePeriod(raw.period),
    rmode: raw.rmode === 'compare' ? 'compare' : 'breakdown'
  };
}

/* ---------- load ---------- */

function readKey(key: string): AppData | null {
  const text = localStorage.getItem(key);
  if (!text) return null;
  return validate(JSON.parse(text)); // JSON.parse throws SyntaxError → caught by caller
}

/**
 * Load once at startup: new key first, then the legacy doubleDay_v1 key.
 * Returns an error message instead of partial data so the store is never
 * overwritten with defaults.
 */
export function loadData(): { data: AppData | null; error: string | null } {
  for (const key of [SKEY, LEGACY_KEY]) {
    try {
      const data = readKey(key);
      if (data) return { data, error: null };
    } catch (e) {
      if (e instanceof DataError) return { data: null, error: e.message };
      // Legacy key may be absent or unreadable JSON; keep looking.
    }
  }
  return { data: null, error: null };
}

/* ---------- save ---------- */

function write(data: AppData): boolean {
  try {
    localStorage.setItem(SKEY, JSON.stringify(data));
    return true;
  } catch {
    return false; // quota or privacy mode; do not crash the app
  }
}

export function saveData(data: AppData): boolean {
  return write(data);
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
const DEBOUNCE_MS = 800;

export function scheduleSave(data: AppData): void {
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; write(data); }, DEBOUNCE_MS);
}

export function flushSave(data: AppData): void {
  if (saveTimer !== null) { clearTimeout(saveTimer); saveTimer = null; }
  write(data);
}

/** Snapshot of persisted fields from the live state. */
export function collect(state: State): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    acts: state.acts,
    blocks: state.blocks,
    notes: state.notes,
    closed: state.closed,
    goals: state.goals,
    timers: state.timers,
    pomodoro: state.pomodoro,
    period: state.period,
    rmode: state.rmode
  };
}

/* ---------- backup ---------- */

/** Nested, versioned backup of the persisted data. */
export function makeBackup(state: State): BackupFile {
  return {
    app: 'double-day',
    exportedAt: new Date().toISOString(),
    data: collect(state)
  };
}

/**
 * Parse a backup file. Accepts both the current nested format
 * ({app, data}) and the legacy flat one ({app, acts, blocks, ...}).
 */
export function parseBackup(text: string): AppData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new DataError('Invalid backup file');
  }
  if (!isObj(parsed) || parsed.app !== 'double-day') throw new DataError('Not a Double Day backup');
  const payload = isObj(parsed.data) ? parsed.data : parsed;
  return validate(payload);
}
