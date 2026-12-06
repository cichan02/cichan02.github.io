import { ACT0, D0, D1, PX, SW, UNCAT } from './constants';
import { dkey, fmt, hm, nowMin, shift, toMin, TODAY } from './dates';
import { clearSubEntries, countEntries, dropGoalSub, liveBlock, mkBlock, moveSubEntries, place, reorderActs, trashToUncat } from './logic';
import { actOf, goalStyle, state } from './state';
import { collect, makeBackup, parseBackup, saveData, DataError } from './storage';
import { openSheet, render, switchView, toast } from './ui';

import type { Block, CatSheet, Goal, GoalPeriod } from './types';

/** Every value a [data-a] element can carry. */
type Action =
  | 'backdrop' | 'tab'
  | 'calprev' | 'calnext' | 'calnow' | 'calday'
  | 'prev' | 'next' | 'goto'
  | 'popen' | 'pclose' | 'rmode' | 'psec' | 'pyear' | 'pmode'
  | 'pgomonth' | 'pmonthback' | 'pgoweek' | 'pweekback' | 'pcapply' | 'pper'
  | 'repprev' | 'repnext' | 'rcat'
  | 'edit' | 'aspl' | 'adj' | 'skip'
  | 'pomact' | 'pomdur' | 'pomstart' | 'pomstop'
  | 'shclose' | 'shtrack' | 'shact' | 'shsub' | 'shdel' | 'shsave' | 'shdone' | 'shskip' | 'shadj'
  | 'close' | 'clclose' | 'clsave'
  | 'expdata' | 'resetall'
  | 'cats' | 'catsback' | 'cnew' | 'catx' | 'cedit' | 'snew' | 'sedit'
  | 'csclose' | 'cssave' | 'csarch' | 'csdel' | 'csmove' | 'csicon' | 'cscolor' | 'csicopen' | 'cscopen'
  | 'gtoggle' | 'gadd' | 'gsedit' | 'gper'
  | 'gsclose' | 'gssave' | 'gsdel' | 'gsperiod' | 'gsact' | 'gssub'
  | 'gsicon' | 'gscolor' | 'gsicopen' | 'gscopen';

interface Ctx {
  v: string | null;
  id: string | null;
  /** data-act of subcategory buttons */
  act: string | null;
  /** the [data-a] element itself */
  el: HTMLElement;
  ev: Event;
}

type Handler = (c: Ctx) => void;

const num = (v: string | null): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const ym = (v: string | null): { y: number; m: number } => {
  const [y, m] = (v ?? '').split('-').map(Number);
  return { y: y ?? 1970, m: (m ?? 1) - 1 };
};

/** Per-activity recording helpers (declared before the action table). */

/** Start a stopwatch recording for one activity (parallel-safe). */
export function startRecording(actId: string): void {
  if (!actId || state.timers[actId]) return;
  const n = new Date();
  state.timers = { ...state.timers, [actId]: { act: actId, day: dkey(n), startMin: n.getHours() * 60 + n.getMinutes(), startTs: Date.now() } };
}

/** Stop one recording and log it as an actual block; null if none. */
export function stopRecording(actId: string): Block | null {
  const t = state.timers[actId];
  if (!t) return null;
  const timers = { ...state.timers };
  delete timers[actId];
  state.timers = timers;
  const lb = liveBlock(t, nowMin());
  const b = mkBlock({ track: 'actual', day: lb.day, start: lb.start, end: lb.end, act: actId }, { name: actOf(actId).n });
  state.blocks = place(state.blocks, b);
  return b;
}

/** Pomodoro countdown finished: log the focused time and clear the timer. */
export function finalizePomodoro(): void {
  const p = state.pomodoro;
  if (!p) return;
  state.pomodoro = null;
  const b = stopRecording(p.act);
  const msg = p.mode === 'focus' ? 'Focus done' : 'Break done';
  toast(b ? `${msg} · ${hm(b.end - b.start)} recorded` : msg);
}

/** Editor sheet state with defaults for every field. */
function mkCatSheet(o: Partial<CatSheet>): CatSheet {
  return { kind: 'parent', id: null, parent: null, title: '', icon: 'star', color: SW[0] ?? '#3B7BF6', arch: false, iconOpen: false, colorOpen: false, ...o };
}

/** "Day is closed" guard: closed days are read-only. */
const denyClosed = (day: string): boolean => {
  if (!state.closed[day]) return false;
  toast('Day is closed — entries are read-only');
  return true;
};

/**
 * Exhaustive handler table: the compiler flags any Action without an entry.
 */
const ACTIONS: Record<Action, Handler> = {
  backdrop: ({ el, ev }) => {
    if (ev.target !== el) return;
    state.sheet = null;
    state.closing = false;
    state.psheet = false;
    state.cs = null;
    render();
  },
  tab: ({ v }) => {
    if (!v || state.tab === v) return;
    state.tab = v as typeof state.tab;
    // Leave the categories drill-down, any editor and the goal editor behind.
    state.cats = false;
    state.catOpen = null;
    state.cs = null;
    state.gs = null;
    switchView();
  },
  calprev: () => {
    state.calM--;
    if (state.calM < 0) { state.calM = 11; state.calY--; }
    render();
  },
  calnext: () => {
    state.calM++;
    if (state.calM > 11) { state.calM = 0; state.calY++; }
    render();
  },
  calnow: () => {
    state.calY = new Date().getFullYear();
    state.calM = new Date().getMonth();
    render();
  },
  calday: ({ v }) => {
    if (!v) return;
    state.day = v;
    state.tab = 'today';
    switchView();
  },
  prev: () => { state.day = shift(state.day, -1); switchView(); },
  next: () => { state.day = shift(state.day, 1); switchView(); },
  goto: () => { state.day = TODAY(); switchView(); },
  popen: () => {
    state.psheet = true;
    state.animSheet = true;
    state.pyear = null;
    state.pmonth = null;
    state.pweek = null;
    state.pmode = 'months';
    state.psec = null;
    state.custom = state.period.t === 'custom' ? { ...state.period } : { start: shift(TODAY(), -6), end: TODAY() };
    render();
  },
  pclose: () => { state.psheet = false; render(); },
  rmode: ({ v }) => {
    if (v === 'breakdown' || v === 'compare') { state.rmode = v; state.rcat = null; render(); }
  },
  psec: ({ v }) => { if (v) { state.psec = state.psec === v ? null : v; render(); } },
  pyear: ({ v }) => {
    const y = num(v);
    state.pyear = state.pyear === y ? null : y;
    state.pmonth = null;
    state.pweek = null;
    state.pmode = 'months';
    render();
  },
  pmode: ({ v }) => {
    if (v === 'months' || v === 'weeks') { state.pmode = v; render(); }
  },
  pgomonth: ({ v }) => { state.pmonth = ym(v); render(); },
  pmonthback: () => { state.pmonth = null; render(); },
  pgoweek: ({ v }) => { if (v) { state.pweek = v; render(); } },
  pweekback: () => { state.pweek = null; render(); },
  pcapply: () => {
    const c = state.custom;
    if (!c.start || !c.end) { toast('Pick both dates'); return; }
    if (c.end < c.start) { toast('"From" must be before "To"'); return; }
    state.period = { t: 'custom', start: c.start, end: c.end };
    state.psheet = false;
    state.rcat = null;
    render();
  },
  pper: ({ v }) => {
    if (!v) return;
    if (v.startsWith('d:')) state.period = { t: 'day', day: v.slice(2) };
    else if (v.startsWith('w:')) state.period = { t: 'week', day: v.slice(2) };
    else if (v.startsWith('m:')) { const { y, m } = ym(v.slice(2)); state.period = { t: 'month', y, m }; }
    else if (v.startsWith('y:')) state.period = { t: 'year', y: num(v.slice(2)) };
    else if (v.startsWith('r')) state.period = { t: 'range', n: num(v.slice(1)) };
    else if (v === 'all') state.period = { t: 'all' };
    state.psheet = false;
    state.pyear = null;
    state.pmonth = null;
    state.pweek = null;
    state.rcat = null;
    render();
  },
  repprev: () => {
    const p = state.period;
    if (p.t === 'day') p.day = shift(p.day, -1);
    else if (p.t === 'week') p.day = shift(p.day, -7);
    else if (p.t === 'month') { const d = new Date(p.y, p.m - 1, 15); p.y = d.getFullYear(); p.m = d.getMonth(); }
    else if (p.t === 'year') p.y--;
    render();
  },
  repnext: () => {
    const p = state.period;
    if (p.t === 'day') p.day = shift(p.day, 1);
    else if (p.t === 'week') p.day = shift(p.day, 7);
    else if (p.t === 'month') { const d = new Date(p.y, p.m + 1, 15); p.y = d.getFullYear(); p.m = d.getMonth(); }
    else if (p.t === 'year') p.y++;
    render();
  },
  // Tap a breakdown segment: focus that category; tapping it again shows all.
  rcat: ({ v }) => {
    state.rcat = state.rcat === v || !v ? null : v;
    render();
  },
  edit: ({ id }) => {
    if (id === 'live') { toast('Stop the timer to edit this entry'); return; }
    const b = state.blocks.find(x => x.id === id);
    if (!b || denyClosed(b.day)) return;
    openSheet({ ...b });
  },
  aspl: ({ id }) => {
    const p = state.blocks.find(x => x.id === id);
    if (!p || denyClosed(p.day)) return;
    p.status = 'done';
    const extra: { sub?: string | null; name?: string } = { sub: p.sub ?? null };
    if (p.name) extra.name = p.name;
    const b = mkBlock({ track: 'actual', day: p.day, start: p.start, end: p.end, act: p.act }, extra);
    state.blocks = place(state.blocks, b);
    state.pop = b.id;
    render();
  },
  skip: ({ id }) => {
    const p = state.blocks.find(x => x.id === id);
    if (!p || denyClosed(p.day)) return;
    p.status = 'skipped';
    render();
  },
  adj: ({ id }) => {
    const p = state.blocks.find(x => x.id === id);
    if (!p || denyClosed(p.day)) return;
    openSheet({ track: 'actual', day: p.day, start: p.start, end: p.end, act: p.act, sub: p.sub ?? null, name: p.name ?? '', planId: p.id });
  },
  pomact: ({ id }) => {
    if (!id || state.pomodoro) return;
    state.pomAct = id;
    render();
  },
  pomdur: ({ v }) => {
    const n = num(v);
    if (n === 25 || n === 5) { state.pomDur = n; render(); }
  },
  pomstart: () => {
    if (state.pomodoro || !state.pomAct) return;
    const n = new Date();
    state.pomodoro = {
      act: state.pomAct,
      day: dkey(n),
      mode: state.pomDur === 5 || state.pomDur === 15 ? 'break' : 'focus',
      durationMin: state.pomDur,
      endTs: Date.now() + state.pomDur * 60000
    };
    // The countdown records the focused activity; reuse a running one.
    if (!state.timers[state.pomAct]) startRecording(state.pomAct);
    render();
  },
  pomstop: () => {
    if (!state.pomodoro) return;
    const p = state.pomodoro;
    state.pomodoro = null;
    const b = stopRecording(p.act);
    toast(b ? `Stopped · ${hm(b.end - b.start)} recorded` : 'Stopped');
    render();
  },
  shclose: () => { state.sheet = null; render(); },
  shtrack: ({ v }) => {
    if (state.sheet && (v === 'plan' || v === 'actual')) { state.sheet.track = v; render(); }
  },
  shact: ({ id }) => {
    if (state.sheet && id) { state.sheet.act = id; state.sheet.sub = null; render(); }
  },
  shsub: ({ id }) => {
    if (state.sheet) { state.sheet.sub = id || null; render(); }
  },
  shdel: () => {
    if (!state.sheet || denyClosed(state.sheet.day)) return;
    state.blocks = state.blocks.filter(b => b.id !== state.sheet?.id);
    state.sheet = null;
    render();
  },
  shdone: () => {
    const s = state.sheet;
    if (!s || !s.id || denyClosed(s.day)) return;
    if (!(s.start >= D0 && s.end > s.start && s.end <= D1)) {
      toast('Check the time: from 06:00 to 24:00');
      return;
    }
    // Apply current edits to the plan block, mark it done and duplicate it
    // into the actual track with the same times.
    const name = (s.name || '').trim();
    const plan = mkBlock({ id: s.id, track: 'plan', day: s.day, start: s.start, end: s.end, act: s.act }, { sub: s.sub, name, status: 'done' });
    state.blocks = place(state.blocks, plan);
    const extra: { sub?: string | null; name?: string } = { sub: s.sub };
    if (name) extra.name = name;
    const b = mkBlock({ track: 'actual', day: s.day, start: s.start, end: s.end, act: s.act }, extra);
    state.blocks = place(state.blocks, b);
    state.pop = b.id;
    state.sheet = null;
    toast(`Recorded ${hm(s.end - s.start)} as planned`);
    render();
  },
  shskip: () => {
    const s = state.sheet;
    if (!s?.id || denyClosed(s.day)) return;
    const p = state.blocks.find(x => x.id === s.id);
    if (p) p.status = 'skipped';
    state.sheet = null;
    render();
  },
  // In-sheet "Adjust": turn this sheet into a pre-filled actual entry linked
  // to the plan — saving it logs the adjusted time and marks the plan done.
  shadj: () => {
    const s = state.sheet;
    if (!s?.id || denyClosed(s.day)) return;
    const p = state.blocks.find(x => x.id === s.id);
    if (!p) { state.sheet = null; render(); return; }
    state.sheet = { id: null, track: 'actual', day: p.day, start: p.start, end: p.end, name: p.name ?? '', act: p.act, sub: p.sub ?? null, planId: p.id };
    render();
  },
  shsave: () => {
    const s = state.sheet;
    if (!s || denyClosed(s.day)) return;
    if (!(s.start >= D0 && s.end > s.start && s.end <= D1)) {
      toast('Check the time: from 06:00 to 24:00');
      return;
    }
    const old = s.id ? state.blocks.find(b => b.id === s.id) : undefined;
    const base: { id?: string; track: 'plan' | 'actual'; day: string; start: number; end: number; act: string } = {
      track: s.track, day: s.day, start: s.start, end: s.end, act: s.act
    };
    if (s.id) base.id = s.id;
    const b = mkBlock(base, { sub: s.sub, name: (s.name || '').trim(), status: old?.status });
    state.blocks = place(state.blocks, b);
    if (s.planId) {
      const p = state.blocks.find(x => x.id === s.planId);
      if (p) p.status = 'done';
    }
    state.sheet = null;
    render();
  },
  close: () => { state.closing = true; state.animSheet = true; render(); },
  clclose: () => { state.closing = false; render(); },
  clsave: () => { state.closed[state.day] = true; state.closing = false; toast('Day closed'); },
  expdata: () => {
    const blob = new Blob([JSON.stringify(makeBackup(state), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'double-day-backup-' + TODAY() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Backup exported');
  },
  resetall: () => {
    if (!confirm('Delete all activities, entries and notes? This cannot be undone.')) return;
    state.blocks = [];
    state.notes = {};
    state.closed = {};
    state.goals = [];
    state.timers = {};
    state.pomodoro = null;
    state.acts = ACT0.map(a => ({ ...a }));
    state.corrupted = null;
    saveData(collect(state));
    render();
  },
  /* ---------- categories: list screen ---------- */
  cats: () => { state.cats = true; switchView(); },
  catsback: () => { state.cats = false; state.catOpen = null; switchView(); },
  cnew: () => {
    state.cs = mkCatSheet({ kind: 'parent', id: null, parent: null, icon: 'star', color: SW[0] ?? '#3B7BF6' });
    state.animSheet = true;
    render();
  },
  catx: ({ id }) => { if (id) { state.catOpen = state.catOpen === id ? null : id; render(); } },
  cedit: ({ id }) => {
    const a = state.acts.find(x => x.id === id);
    if (!a) return;
    state.cs = mkCatSheet({ kind: 'parent', id: a.id, parent: null, title: a.n, icon: a.i, color: a.c, arch: a.arch });
    state.animSheet = true;
    render();
  },
  snew: ({ id }) => {
    const a = state.acts.find(x => x.id === id);
    if (!a) return;
    state.catOpen = a.id;
    state.cs = mkCatSheet({ kind: 'sub', id: null, parent: a.id, icon: a.i });
    state.animSheet = true;
    render();
  },
  sedit: ({ act, id }) => {
    const a = state.acts.find(x => x.id === act);
    const s = a?.subs.find(x => x.id === id);
    if (!a || !s) return;
    state.catOpen = a.id;
    state.cs = mkCatSheet({ kind: 'sub', id: s.id, parent: a.id, title: s.n, icon: s.i, arch: s.arch });
    state.animSheet = true;
    render();
  },

  /* ---------- categories: editor sheet ---------- */
  csclose: () => { state.cs = null; render(); },
  csicopen: () => { if (state.cs) { state.cs.iconOpen = !state.cs.iconOpen; render(); } },
  cscopen: () => { if (state.cs) { state.cs.colorOpen = !state.cs.colorOpen; render(); } },
  csicon: ({ v }) => { if (state.cs && v) { state.cs.icon = v; render(); } },
  cscolor: ({ v }) => { if (state.cs && v) { state.cs.color = v; state.cs.colorOpen = false; render(); } },
  csarch: () => { if (state.cs) { state.cs.arch = !state.cs.arch; render(); } },
  csmove: ({ id }) => {
    if (state.cs && id && id !== state.cs.parent) { state.cs.parent = id; render(); }
  },
  cssave: () => {
    const cs = state.cs;
    if (!cs) return;
    const title = cs.title.trim();
    if (!title) { toast('Enter a name'); return; }
    if (cs.kind === 'parent') {
      if (cs.id) {
        const a = state.acts.find(x => x.id === cs.id);
        if (!a) { state.cs = null; render(); return; }
        a.n = title;
        a.i = cs.icon;
        a.c = cs.color;
        a.arch = cs.arch;
      } else {
        const id = 'a' + Date.now();
        state.acts.push({ id, n: title, c: cs.color, i: cs.icon, arch: cs.arch, subs: [] });
      }
    } else {
      const parent = state.acts.find(x => x.id === cs.parent);
      if (!parent) { toast('Pick a parent category'); return; }
      if (cs.id) {
        const from = state.acts.find(x => x.subs.some(s => s.id === cs.id));
        const s = from?.subs.find(x => x.id === cs.id);
        if (!from || !s) { state.cs = null; render(); return; }
        s.n = title;
        s.i = cs.icon;
        s.arch = cs.arch;
        if (from.id !== parent.id) {
          from.subs = from.subs.filter(x => x.id !== s.id);
          parent.subs.push(s);
          state.blocks = moveSubEntries(state.blocks, s.id, from.id, parent.id);
          // Goals tracking the moved sub follow it to the new parent.
          state.goals = state.goals.map(g => (g.sub === s.id ? { ...g, act: parent.id } : g));
        }
      } else {
        parent.subs.push({ id: 's' + Date.now(), n: title, i: cs.icon, arch: cs.arch });
        state.catOpen = parent.id;
      }
    }
    state.cs = null;
    toast('Saved');
    render();
  },
  csdel: () => {
    const cs = state.cs;
    if (!cs?.id) return;
    if (cs.kind === 'parent') {
      const a = actOf(cs.id);
      const n = countEntries(state.blocks, cs.id);
      if (!confirm(`Delete "${a.n}"? Its ${n} ${n === 1 ? 'entry' : 'entries'} move to Uncategorised.`)) return;
      state.blocks = trashToUncat(state.blocks, cs.id);
      // Goals tracking the trashed category follow its entries to Uncategorised.
      state.goals = state.goals.map(g => (g.act === cs.id ? dropGoalSub({ ...g, act: UNCAT }) : g));
      if (state.timers[cs.id]) {
        const timers = { ...state.timers };
        delete timers[cs.id];
        state.timers = timers;
      }
      if (state.pomodoro?.act === cs.id) state.pomodoro = null;
      if (state.pomAct === cs.id) state.pomAct = state.acts.find(x => x.id !== cs.id && !x.arch)?.id ?? UNCAT;
      state.acts = state.acts.filter(x => x.id !== cs.id);
      if (state.catOpen === cs.id) state.catOpen = null;
      toast(`${a.n} deleted`);
    } else {
      const from = state.acts.find(x => x.subs.some(s => s.id === cs.id));
      const s = from?.subs.find(x => x.id === cs.id);
      if (!from || !s) { state.cs = null; render(); return; }
      const n = countEntries(state.blocks, from.id, s.id);
      if (!confirm(`Delete "${s.n}"? Its ${n} ${n === 1 ? 'entry stays' : 'entries stay'} in "${from.n}".`)) return;
      state.blocks = clearSubEntries(state.blocks, s.id);
      // Goals tracking the deleted sub keep tracking the whole parent.
      state.goals = state.goals.map(g => (g.sub === s.id ? dropGoalSub(g) : g));
      from.subs = from.subs.filter(x => x.id !== s.id);
      toast(`${s.n} deleted`);
    }
    state.cs = null;
    render();
  },

  /* ---------- goals ---------- */
  gtoggle: () => { state.gopen = !state.gopen; render(); },
  gadd: () => {
    // A new goal starts as its target category: icon and colour inherit.
    const act = state.acts.find(a => !a.arch)?.id ?? null;
    const st = goalStyle(act);
    state.gs = {
      id: null, title: '', icon: st.i, color: st.c, act, sub: null,
      period: 'week', limit: '1', iconOpen: false, colorOpen: false, iconPicked: false, colorPicked: false
    };
    state.animSheet = true;
    render();
  },
  gsedit: ({ id }) => {
    const g = state.goals.find(x => x.id === id);
    if (!g) return;
    state.gs = {
      id: g.id, title: g.n, icon: g.i, color: g.c, act: g.act, sub: g.sub ?? null,
      period: g.period, limit: String(g.limit), iconOpen: false, colorOpen: false, iconPicked: false, colorPicked: false
    };
    state.animSheet = true;
    render();
  },
  gper: ({ v }) => {
    if (!v) return;
    const sel = state.gsel;
    if (v.startsWith('d:')) sel.day = v.slice(2);
    else if (v.startsWith('w:')) sel.week = v.slice(2);
    else if (v.startsWith('m:')) { const { y, m } = ym(v.slice(2)); sel.month = { y, m }; }
    else if (v.startsWith('y:')) sel.year = num(v.slice(2));
    render();
  },

  /* ---------- goal editor sheet ---------- */
  gsclose: () => { state.gs = null; render(); },
  gsicopen: () => { if (state.gs) { state.gs.iconOpen = !state.gs.iconOpen; render(); } },
  gscopen: () => { if (state.gs) { state.gs.colorOpen = !state.gs.colorOpen; render(); } },
  gsicon: ({ v }) => { if (state.gs && v) { state.gs.icon = v; state.gs.iconPicked = true; render(); } },
  gscolor: ({ v }) => { if (state.gs && v) { state.gs.color = v; state.gs.colorPicked = true; state.gs.colorOpen = false; render(); } },
  // An empty id means "All categories"; picking a category resets its sub
  // and re-seeds icon/colour until the user picks their own.
  gsact: ({ id }) => {
    if (!state.gs) return;
    state.gs.act = id || null;
    state.gs.sub = null;
    if (!state.gs.iconPicked) state.gs.icon = goalStyle(state.gs.act).i;
    if (!state.gs.colorPicked) state.gs.color = goalStyle(state.gs.act).c;
    render();
  },
  gssub: ({ id }) => { if (state.gs) { state.gs.sub = id || null; render(); } },
  gsperiod: ({ v }) => {
    if (state.gs && (v === 'day' || v === 'week' || v === 'month' || v === 'year')) {
      state.gs.period = v as GoalPeriod;
      render();
    }
  },
  gssave: () => {
    const gs = state.gs;
    if (!gs) return;
    const title = gs.title.trim();
    if (!title) { toast('Enter a name'); return; }
    const limit = Number(gs.limit);
    if (!Number.isFinite(limit) || limit <= 0) { toast('Enter a limit in hours'); return; }
    const g: Goal = { id: gs.id ?? 'g' + Date.now(), n: title, i: gs.icon, c: gs.color, act: gs.act, period: gs.period, limit };
    if (gs.act && gs.sub) g.sub = gs.sub;
    state.goals = gs.id ? state.goals.map(x => (x.id === gs.id ? g : x)) : [...state.goals, g];
    state.gs = null;
    toast('Saved');
    render();
  },
  gsdel: () => {
    const gs = state.gs;
    if (!gs?.id) return;
    const g = state.goals.find(x => x.id === gs.id);
    if (!g) { state.gs = null; render(); return; }
    if (!confirm(`Delete "${g.n}"?`)) return;
    state.goals = state.goals.filter(x => x.id !== gs.id);
    state.gs = null;
    toast(`${g.n} deleted`);
    render();
  }
};

/* ---------- timeline range selection ---------- */
interface Drag { col: HTMLElement; track: string; a: number; s: number; e: number }
let drag: Drag | null = null;
let suppress = false;

/* ---------- category reorder (drag handle) ---------- */
interface CatDrag { id: string; target: string | null }
let catDrag: CatDrag | null = null;

const minAt = (col: HTMLElement, y: number): number => {
  const r = col.getBoundingClientRect();
  return Math.max(D0, Math.min(D1 - 10, D0 + Math.floor((y - r.top) / PX) * 10));
};

function drawSel(): void {
  if (!drag) return;
  let el = drag.col.querySelector('.sel') as HTMLElement | null;
  if (!el) {
    el = document.createElement('div');
    el.className = 'sel';
    drag.col.appendChild(el);
  }
  el.style.top = ((drag.s - D0) / 10) * PX + 'px';
  el.style.height = ((drag.e - drag.s) / 10) * PX + 'px';
}

function colClick(ev: Event): void {
  if (suppress) return;
  const col = (ev.target as Element | null)?.closest?.('.col') as HTMLElement | null;
  if (!col) return;
  if (denyClosed(state.day)) return;
  const m = minAt(col, (ev as MouseEvent).clientY);
  openSheet({ track: col.dataset.track as 'plan' | 'actual', start: m, end: Math.min(D1, m + 30) });
}

function dispatch(el: Element, ev: Event): void {
  const t = el as HTMLElement;
  const key = t.dataset.a;
  const handler = ACTIONS[key as Action] as Handler | undefined;
  if (!handler || !key) { colClick(ev); return; }
  handler({
    v: t.dataset.v ?? null,
    id: t.dataset.id ?? null,
    act: t.dataset.act ?? null,
    el: t,
    ev
  });
}

/* ---------- import helper ---------- */
export function importBackup(file: File): void {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const data = parseBackup(String(fr.result));
      state.acts = data.acts;
      state.blocks = data.blocks;
      state.notes = data.notes;
      state.closed = data.closed;
      state.goals = data.goals;
      state.timers = data.timers;
      state.pomodoro = data.pomodoro && data.pomodoro.day === TODAY() && data.pomodoro.endTs > Date.now() ? data.pomodoro : null;
      state.corrupted = null;
      saveData(collect(state));
      toast('Backup imported');
      render();
    } catch (e) {
      if (e instanceof DataError) {
        toast(e.message);
        if (state.corrupted) state.corrupted = e.message;
      } else {
        toast('Invalid backup file');
      }
      if (state.corrupted) render();
    }
  };
  fr.readAsText(file);
}

/** Wire all listeners once from main.ts. */
export function initActions(app: HTMLElement): void {
  document.addEventListener('click', e => {
    const t = (e.target as Element | null)?.closest('[data-a]');
    if (!t) { colClick(e); return; }
    dispatch(t, e);
  });

  document.addEventListener('input', e => {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (el.id === 'sh-name' && state.sheet) state.sheet.name = el.value;
    else if (el.id === 'cs-title' && state.cs) state.cs.title = el.value;
    else if (el.id === 'gs-title' && state.gs) state.gs.title = el.value;
    else if (el.id === 'gs-limit' && state.gs) state.gs.limit = el.value;
    else if (el.id === 'cs-color') {
      // Live preview without render(): rebuilding the DOM would close the
      // open native color dialog.
      if (state.cs) state.cs.color = el.value;
      const dot = document.getElementById('cs-dot');
      const sw = document.getElementById('cs-color-sw');
      if (dot instanceof HTMLElement) dot.style.setProperty('--c', el.value);
      if (sw instanceof HTMLElement) sw.style.setProperty('--c', el.value);
    } else if (el.id === 'gs-color') {
      // Same live-preview trick as cs-color above.
      if (state.gs) state.gs.color = el.value;
      const dot = document.getElementById('gs-dot');
      const sw = document.getElementById('gs-color-sw');
      if (dot instanceof HTMLElement) dot.style.setProperty('--c', el.value);
      if (sw instanceof HTMLElement) sw.style.setProperty('--c', el.value);
    }
  });

  document.addEventListener('change', e => {
    const el = e.target as HTMLInputElement;
    const id = el.id, v = el.value;
    if (id === 'impfile' && el.files && el.files[0]) {
      const f = el.files[0];
      el.value = '';
      importBackup(f);
      return;
    }
    if (id === 'cs-color' && state.cs) { state.cs.color = v; state.cs.colorOpen = false; render(); return; }
    if (id === 'gs-color' && state.gs) { state.gs.color = v; state.gs.colorOpen = false; render(); return; }
    if (id === 'sh-start' && v && state.sheet) {
      state.sheet.start = toMin(v);
      // Auto-adjust End when it no longer follows Start, but do it in place:
      // a full render() would rebuild the sheet and kick out the open
      // native time picker (the End handler never re-renders, that's why
      // its picker works).
      if (state.sheet.end <= state.sheet.start) {
        state.sheet.end = Math.min(1440, state.sheet.start + 30);
        const endInput = document.getElementById('sh-end') as HTMLInputElement | null;
        if (endInput) endInput.value = fmt(state.sheet.end);
      }
    } else if (id === 'sh-end' && v && state.sheet) {
      state.sheet.end = v === '00:00' ? 1440 : toMin(v);
    } else if (id === 'pc-start') state.custom.start = v;
    else if (id === 'pc-end') state.custom.end = v;
  });

  app.addEventListener('pointerdown', e => {
    // Category reorder drag: works for mouse and touch, handle only.
    // The id lives on the parent .catrow ([data-catrow]), not on the handle.
    const h = (e.target as Element | null)?.closest?.('.dnd') as HTMLElement | null;
    const row = h?.closest('[data-catrow]') as HTMLElement | null;
    if (row?.dataset.catrow && h) {
      e.preventDefault();
      catDrag = { id: row.dataset.catrow, target: null };
      row.classList.add('lift');
      try { h.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      return;
    }
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const col = (e.target as Element | null)?.closest?.('.col') as HTMLElement | null;
    if (!col || (e.target as Element)?.closest?.('.blk')) return;
    if (state.closed[state.day]) return; // closed day: no drag-select
    const m = minAt(col, e.clientY);
    drag = { col, track: col.dataset.track ?? 'plan', a: m, s: m, e: m + 10 };
    col.setPointerCapture(e.pointerId);
    drawSel();
  });

  app.addEventListener('pointermove', e => {
    if (catDrag) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-catrow]') as HTMLElement | null;
      const t = el?.dataset.catrow ?? null;
      if (t !== catDrag.target) {
        document.querySelectorAll('[data-catrow].over').forEach(x => x.classList.remove('over'));
        catDrag.target = t;
        if (t && t !== catDrag.id) el?.classList.add('over');
      }
      return;
    }
    if (!drag) return;
    const m = minAt(drag.col, e.clientY);
    drag.s = Math.min(drag.a, m);
    drag.e = Math.max(drag.a, m) + 10;
    drawSel();
  });

  const endCatDrag = (): void => {
    if (!catDrag) return;
    const { id, target } = catDrag;
    document.querySelectorAll('[data-catrow].lift,[data-catrow].over').forEach(x => x.classList.remove('lift', 'over'));
    catDrag = null;
    if (target && target !== id) {
      const acts = reorderActs(state.acts, id, target);
      if (acts) state.acts = acts;
    }
    render();
  };

  app.addEventListener('pointerup', () => {
    if (catDrag) { endCatDrag(); return; }
    if (!drag) return;
    const d = drag;
    drag = null;
    suppress = true;
    setTimeout(() => { suppress = false; }, 0);
    if (denyClosed(state.day)) return;
    openSheet({
      track: d.track as 'plan' | 'actual',
      start: d.s,
      end: Math.min(d.e, D1),
      act: d.track === 'actual' ? (state.pomAct || state.acts.find(a => !a.arch)?.id || UNCAT) : (state.acts.find(a => !a.arch)?.id ?? UNCAT)
    });
  });

  app.addEventListener('pointercancel', () => {
    if (catDrag) {
      document.querySelectorAll('[data-catrow].lift,[data-catrow].over').forEach(x => x.classList.remove('lift', 'over'));
      catDrag = null;
    }
  });
}
