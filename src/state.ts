import { ACT0, SW } from './constants';
import { TODAY } from './dates';
import { shift } from './dates';
import type { Block, State, SubActivity } from './types';

export const state: State = {
  tab: 'today',
  day: TODAY(),
  acts: ACT0.map(a => ({ ...a })),
  blocks: [],
  timers: {},
  pomodoro: null,
  pomDur: 25,
  pomAct: 'work',
  recPlannedAct: 'work',
  sheet: null,
  closing: false,
  closed: {},
  notes: {},
  goals: { sport: 3, study: 4 },
  period: { t: 'week', day: TODAY() },
  psheet: false,
  pyear: null,
  pmode: 'months',
  pmonth: null,
  pweek: null,
  psec: null,
  rmode: 'breakdown',
  custom: { start: shift(TODAY(), -6), end: TODAY() },
  openAct: null,
  newSubFor: null,
  newSubIcon: 'star',
  newName: '',
  newColor: SW[7] ?? '#14A9B8',
  newIcon: 'star',
  toast: '',
  scroll: null,
  animView: true,
  animSheet: false,
  pop: null,
  calMode: 'month',
  calY: new Date().getFullYear(),
  calM: new Date().getMonth(),
  corrupted: null
};

/** Activity by id with a graceful fallback for deleted ones. */
export const actOf = (id: string) =>
  state.acts.find(a => a.id === id) ?? { id, n: 'Deleted', c: '#8E96A3', i: 'star', subs: [] };

export const subOf = (actId: string, subId: string | null | undefined): SubActivity | null =>
  (subId && (actOf(actId).subs ?? []).find(s => s.id === subId)) || null;

export const blockName = (b: Block): string =>
  b.name || subOf(b.act, b.sub)?.n || actOf(b.act).n;
