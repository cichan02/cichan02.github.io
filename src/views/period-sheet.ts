import { calInfo, periodIsFuture } from '../logic';
import { daysBetween, parseKey, pad, shift, TODAY, weekStartOf } from '../dates';
import { X } from '../icons';
import { state } from '../state';
import { esc } from '../util';
import { encodePeriod as enc, } from '../periods';
import { periodIs } from './report';
import type { Period } from '../types';

const DAY_LBL_FMT = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short' });
const WK_FMT = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });

/** Report period picker sheet. */
export function periodSheet(): string {
  const info = calInfo(state.blocks), todayK = TODAY(), now = new Date();
  // Years and year-months that hold entries, built once per sheet render.
  const hasYear = new Set<string>(), hasMonth = new Set<string>();
  for (const d of Object.keys(info)) {
    hasYear.add(d.slice(0, 4));
    hasMonth.add(d.slice(0, 7));
  }
  const dayLbl = (d: string): string => DAY_LBL_FMT.format(parseKey(d));
  const wk = (d: string): string => WK_FMT.format(parseKey(d));
  const CAL = '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3.5V7M16 3.5V7"/>';
  const chev = (open: boolean): string =>
    `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${open ? '<path d="M6 9l6 6 6-6"/>' : '<path d="M9 6l6 6-6 6"/>'}</svg>`;
  const secRow = (key: string, label: string, icoPath?: string): string => {
    const open = state.psec === key;
    return `<button class="pitem" data-a="psec" data-v="${key}">${icoPath ? `<svg class="cico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CAL}</svg>` : chev(open)}<span class="nm">${label}</span></button>`;
  };
  const sel = (label: string, v: string, on: boolean, dim = false, act = 'pper'): string =>
    `<button class="psub${dim ? ' dim' : ''}" data-a="${act}" data-v="${v}"><span class="nm">${esc(label)}</span><span class="sp"></span>${on ? '<span class="ok">✓</span>' : ''}</button>`;

  let curBody = '';
  if (state.psec === 'cur') {
    const ws0 = weekStartOf(todayK);
    const nextM = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const rows: Array<[string, Period]> = [
      ['Tomorrow', { t: 'day', day: shift(todayK, 1) }],
      ['Today', { t: 'day', day: todayK }],
      ['Yesterday', { t: 'day', day: shift(todayK, -1) }],
      ['Next Week', { t: 'week', day: shift(ws0, 7) }],
      ['This Week', { t: 'week', day: ws0 }],
      ['Last Week', { t: 'week', day: shift(ws0, -7) }],
      ['Next Month', { t: 'month', y: nextM.getFullYear(), m: nextM.getMonth() }],
      ['This Month', { t: 'month', y: now.getFullYear(), m: now.getMonth() }],
      ['Last Month', { t: 'month', y: prevM.getFullYear(), m: prevM.getMonth() }]
    ];
    curBody = rows.map(([l, p]) => sel(l, enc(p), periodIs(p), periodIsFuture(p), 'prel')).join('');
  }

  let body = '';
  if (state.psec === 'rec') {
    [7, 14, 30, 90, 365].forEach(n => { body += sel(`Last ${n} days`, 'r' + n, periodIs({ t: 'range', n })); });
  }
  if (state.psec === 'custom') {
    body += `<div class="two" style="margin:4px 0 0 27px"><div><label class="f" for="pc-start">From</label><input type="date" id="pc-start" value="${state.custom.start}"></div>
      <div><label class="f" for="pc-end">To</label><input type="date" id="pc-end" value="${state.custom.end}"></div></div>
      <div style="margin:12px 0 4px 27px"><button class="btn pri" style="width:100%;padding:12px;border-radius:14px" data-a="pcapply">Apply</button></div>`;
  }

  const firstDay = state.blocks.length ? state.blocks.reduce((m, b) => (b.day < m ? b.day : m), state.blocks[0]?.day ?? todayK) : todayK;
  let years = '';
  // The current year and one year ahead show up (ahead dimmed), like the mockup.
  for (let y = now.getFullYear() + 1; y >= +firstDay.slice(0, 4); y--) {
    const has = hasYear.has(String(y));
    const open = state.pyear === y;
    years += open
      ? `<div class="yhead"><button class="pmain" data-a="pper" data-v="y:${y}"><span class="nm">${y}</span><span class="sp"></span>${periodIs({ t: 'year', y }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pyear" data-v="${y}" aria-label="Close ${y}">${chev(true)}</button><div class="seg">${['months', 'weeks'].map(md => `<button class="${state.pmode === md ? 'on' : ''}" data-a="pmode" data-v="${md}">${md === 'months' ? 'Months' : 'Weeks'}</button>`).join('')}</div></div>`
      : `<div class="psplit top"><button class="pmain${has ? '' : ' dim'}" data-a="pper" data-v="y:${y}"><span class="nm">${y}</span><span class="sp"></span>${periodIs({ t: 'year', y }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pyear" data-v="${y}" aria-label="Open ${y}">${chev(false)}</button></div>`;
    if (!open) continue;
    if (state.pmonth && state.pmonth.y === y) {
      const { y: my, m: mm } = state.pmonth;
      const dm = Object.keys(info).filter(d => d.startsWith(`${my}-${pad(mm + 1)}`)).sort().reverse();
      years += `<button class="psub" data-a="pmonthback"><span class="nm">‹ Months</span></button>
        ${dm.length ? dm.map(dd => sel(dayLbl(dd), 'd:' + dd, periodIs({ t: 'day', day: dd }))).join('') : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this month.</div>'}`;
      continue;
    }
    if (state.pweek && state.pweek.startsWith(String(y))) {
      const ws = state.pweek;
      const dw = daysBetween(ws, shift(ws, 6)).filter(dd => info[dd]).reverse();
      years += `<button class="psub" data-a="pweekback"><span class="nm">‹ Weeks</span></button>
        ${dw.length ? dw.map(dd => sel(dayLbl(dd), 'd:' + dd, periodIs({ t: 'day', day: dd }))).join('') : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this week.</div>'}`;
      continue;
    }
    if (state.pmode === 'months') {
      for (let m = 11; m >= 0; m--) {
        const has = hasMonth.has(`${y}-${pad(m + 1)}`);
        const mn = new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(y, m, 1));
        years += `<div class="psplit"><button class="pmain${has ? '' : ' dim'}" data-a="pper" data-v="m:${y}-${pad(m + 1)}"><span class="nm">${mn}</span><span class="sp"></span>${periodIs({ t: 'month', y, m }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pgomonth" data-v="${y}-${pad(m + 1)}" aria-label="Open ${mn}">${chev(false)}</button></div>`;
      }
    } else {
      const weeks = [...new Set(Object.keys(info).filter(d => d.startsWith(String(y))).map(weekStartOf))].sort().reverse();
      years += weeks.length
        ? weeks.map(ws => `<div class="psplit"><button class="pmain" data-a="pper" data-v="w:${ws}"><span class="nm">${esc(wk(ws))} – ${esc(wk(shift(ws, 6)))}</span><span class="sp"></span>${periodIs({ t: 'week', day: ws }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pgoweek" data-v="${ws}" aria-label="Open week">${chev(false)}</button></div>`).join('')
        : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this year yet.</div>';
    }
  }

  return `<div class="bd enter" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Period"><div class="grab"></div>
    <div class="psh-hdr"><button class="ib" style="background:var(--soft)" data-a="pclose" aria-label="Close">${X}</button><div class="psh-t">Period</div></div>
    ${secRow('cur', 'Current Periods')}
    ${state.psec === 'cur' ? curBody : ''}
    ${secRow('rec', 'Recent Days')}
    ${state.psec === 'rec' ? body : ''}
    ${secRow('custom', 'Custom', 'cal')}
    ${state.psec === 'custom' ? body : ''}
    <button class="pitem" data-a="pper" data-v="all"><svg class="cico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CAL}</svg><span class="nm">Complete History</span></button>
    ${years}
  </div></div>`;
}
