import { goalProgress } from '../logic';
import type { CalInfo, GoalProgress } from '../logic';
import { hm, parseKey, pad, shift, TODAY, weekStartOf } from '../dates';
import { CH, ico } from '../icons';
import { chip } from './chips';
import { state } from '../state';
import { esc } from '../util';
import type { Goal, GoalPeriod } from '../types';

const MODES: Array<[GoalPeriod, string]> = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']];

const DAY_FULL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const DAY_SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const MONTH_LONG = new Intl.DateTimeFormat('en', { month: 'long' });

const wk = (k: string): string => DAY_SHORT.format(parseKey(k));

/** First year with entries, or the current year when the store is empty. */
const firstYear = (): number =>
  state.blocks.length
    ? +state.blocks.reduce((m, b) => (b.day < m ? b.day : m), state.blocks[0]?.day ?? TODAY()).slice(0, 4)
    : new Date().getFullYear();

/** Encoded `gper` value of the selected period of a mode. */
const selVal = (m: GoalPeriod): string =>
  m === 'day' ? 'd:' + state.gsel.day
  : m === 'week' ? 'w:' + state.gsel.week
  : m === 'month' ? 'm:' + state.gsel.month.y + '-' + pad(state.gsel.month.m + 1)
  : 'y:' + state.gsel.year;

/** Navigable period chips of one goals list, selected one underlined. */
function chipRow(m: GoalPeriod, info: CalInfo): string {
  const sel = state.gsel;
  let chips: Array<[string, string]>;
  if (m === 'day') {
    const d = parseKey(sel.day), y = d.getFullYear(), mo = d.getMonth(), dim = new Date(y, mo + 1, 0).getDate();
    chips = Array.from({ length: dim }, (_, i) => {
      const k = `${y}-${pad(mo + 1)}-${pad(i + 1)}`;
      return [DAY_FULL.format(parseKey(k)), 'd:' + k];
    });
  } else if (m === 'week') {
    const y = String(parseKey(sel.week).getFullYear());
    const weeks = [...new Set(Object.keys(info).filter(k => k.startsWith(y)).map(weekStartOf))].sort();
    chips = weeks.map(ws => {
      const end = shift(ws, 6);
      return [`${wk(ws)} – ${wk(end)} ${parseKey(end).getFullYear()}`, 'w:' + ws];
    });
  } else if (m === 'month') {
    const now = new Date(), curY = now.getFullYear(), curM = now.getMonth(), fy = firstYear();
    chips = [];
    for (let y = fy; y <= curY; y++) {
      for (let mo = 0; mo < 12; mo++) {
        if (y === curY && mo > curM) break;
        const label = MONTH_LONG.format(new Date(y, mo, 1)) + (fy !== curY ? ` ${y}` : '');
        chips.push([label, `m:${y}-${pad(mo + 1)}`]);
      }
    }
  } else {
    const cur = new Date().getFullYear();
    chips = [];
    for (let y = firstYear(); y <= cur; y++) chips.push([String(y), 'y:' + y]);
  }
  const on = selVal(m);
  return `<div class="qrow">${chips.map(([l, v]) => chip({ label: l, value: v, on: v === on, act: 'gper' })).join('')}</div>`;
}

/** One goal row: icon, title, logged/limit and a progress bar with a now-tick. */
function goalRow(g: Goal, pr: GoalProgress): string {
  const logged = pr.logged ? esc(hm(pr.logged)) : '0';
  const tick = pr.tick != null ? `<b style="left:calc(${(pr.tick * 100).toFixed(1)}% - 1px)"></b>` : '';
  // Black mark for the planned hours — like the plan tick on the Report bars.
  const mark = pr.limit > 0 && pr.planned > 0
    ? `<b class="pm" style="left:calc(${Math.min(99, (pr.planned / pr.limit) * 100).toFixed(1)}% - 1px)"></b>`
    : '';
  return `<button class="grow" data-a="gsedit" data-id="${g.id}" aria-label="Edit ${esc(g.n)}">
    <span class="row">${ico(g)}<span class="gn">${esc(g.n)}</span><span class="sp"></span><span class="gv${pr.over ? ' over' : ''}${pr.logged ? '' : ' zero'}"><b>${logged}</b> / ${esc(hm(pr.limit))}</span></span>
    <span class="bar" style="--c:${pr.over ? 'var(--bad)' : 'var(--acc)'}"><i style="width:${(pr.fill * 100).toFixed(1)}%"></i>${mark}${tick}</span>
  </button>`;
}

/** The card of goals for one mode, or '' when the mode has no goals. */
function goalCard(m: GoalPeriod): string {
  const list = state.goals.filter(g => g.period === m);
  if (!list.length) return '';
  const rows = list.map(g => goalRow(g, goalProgress(g, state.gsel, state.blocks, state.timers))).join('');
  return `<div class="card lst">${rows}</div>`;
}

/** "Goals ▾ +" header and the stacked per-period lists (mockups 1, 7, 8). */
export function goalsSection(info: CalInfo): string {
  const lists = MODES.map(([m]) => {
    const card = goalCard(m);
    return card ? `<div class="gsec">${chipRow(m, info)}${card}</div>` : '';
  }).join('');
  const body = state.gopen
    ? (lists || '<div class="card small mute" style="text-align:center;padding:18px">No goals yet — tap + to add one.</div>')
    : '';
  return `<div id="goals"><div class="ghead"><b>Goals</b><button class="gchv" data-a="gtoggle" aria-label="${state.gopen ? 'Hide goals' : 'Show goals'}">${CH(state.gopen ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6')}</button><span class="sp"></span><button class="gplus" data-a="gadd" aria-label="New goal">${CH('M12 5v14M5 12h14')}</button></div>${body}</div>`;
}
