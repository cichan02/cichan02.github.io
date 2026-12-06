import { ACT0, UNCAT } from './constants';
import { TODAY, shift, weekStartOf } from './dates';
import type { Activity, Block, State, SubActivity } from './types';

export const state: State = {
  tab: 'today',
  day: TODAY(),
  acts: ACT0.map(a => ({ ...a })),
  blocks: [],
  timers: {},
  sheet: null,
  closing: false,
  closed: {},
  notes: {},
  goals: [],
  period: { t: 'week', day: TODAY() },
  psheet: false,
  pyear: null,
  pmode: 'months',
  pmonth: null,
  pweek: null,
  psec: null,
  rmode: 'breakdown',
  chipBase: { t: 'day', day: TODAY() },
  chipRel: true,
  custom: { start: shift(TODAY(), -6), end: TODAY() },
  cats: false,
  catOpen: null,
  cs: null,
  rcat: null,
  toast: '',
  scroll: null,
  animView: true,
  animSheet: false,
  pop: null,
  calY: new Date().getFullYear(),
  calM: new Date().getMonth(),
  gopen: true,
  gsel: {
    day: TODAY(),
    week: weekStartOf(TODAY()),
    month: { y: new Date().getFullYear(), m: new Date().getMonth() },
    year: new Date().getFullYear()
  },
  gs: null,
  corrupted: null
};

/** The built-in fallback shown for entries whose category was trashed. */
export const UNCAT_ACT: Activity = { id: UNCAT, n: 'Uncategorised', c: '#8E96A3', i: 'uncat', arch: false, subs: [] };

/** Activity by id; unknown ids (trashed categories) fall back to Uncategorised. */
export const actOf = (id: string): Activity =>
  state.acts.find(a => a.id === id) ?? { ...UNCAT_ACT, id };

export const subOf = (actId: string, subId: string | null | undefined): SubActivity | null =>
  (subId && (actOf(actId).subs ?? []).find(s => s.id === subId)) || null;

export const blockName = (b: Block): string =>
  b.name || subOf(b.act, b.sub)?.n || actOf(b.act).n;

/** Icon and colour a goal inherits from its target category (null → all-categories marker). */
export const goalStyle = (actId: string | null): { i: string; c: string } =>
  actId ? { i: actOf(actId).i, c: actOf(actId).c } : { i: 'crown', c: '#8E96A3' };

/** Default goal title: the tracked subcategory, else the parent category; none for all categories. */
export const goalTitle = (actId: string | null, subId: string | null): string =>
  actId ? (subOf(actId, subId)?.n ?? actOf(actId).n) : '';
