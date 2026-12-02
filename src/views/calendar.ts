import { calInfo, domC } from '../logic';
import { actOf, state } from '../state';
import { TODAY } from '../dates';
import { CH, SVG } from '../icons';

type DayInfo = { pm: number; am: number; P: Record<string, number>; A: Record<string, number> };

function monthGrid(
  y: number, m: number, info: Record<string, DayInfo>, todayK: string, selDay: string, act: string, pre = ''
): string {
  const off = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
  const wd = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(w => `<div class="wd">${w}</div>`).join('');
  let cells = wd + '<div></div>'.repeat(off);
  for (let d = 1; d <= dim; d++) {
    const day = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const o = info[day];
    const pc = o && o.pm ? domC(o.P) : null;
    const ac = o && o.am ? domC(o.A) : null;
    cells += `<button class="cell${day === todayK ? ' t' : ''}${day === selDay ? ' s' : ''}" data-a="${act}" data-v="${pre}${day}"><span class="dn">${d}</span><span class="dots">${pc ? `<i class="dp" style="--c:${actOf(pc).c}"></i>` : ''}${ac ? `<i style="--c:${actOf(ac).c}"></i>` : ''}</span></button>`;
  }
  return `<div class="mcal">${cells}</div>`;
}

export function calendarView(): string {
  const info = calInfo(state.blocks), todayK = TODAY();
  let body: string;
  if (state.calMode === 'month') {
    const y = state.calY, m = state.calM;
    body = `<div class="card">${monthGrid(y, m, info, todayK, '', 'calday')}
      <div class="small mute" style="margin-top:10px;text-align:center">Ring — plan, dot — actual, color — top activity</div></div>`;
  } else {
    let months = '';
    for (let m = 0; m < 12; m++) {
      const off = (new Date(state.calY, m, 1).getDay() + 6) % 7, dim = new Date(state.calY, m + 1, 0).getDate();
      let cells = '<div></div>'.repeat(off);
      for (let d = 1; d <= dim; d++) {
        const day = `${state.calY}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const o = info[day];
        const c = o ? (o.am ? domC(o.A) : domC(o.P)) : null;
        cells += `<button class="mc${day === todayK ? ' t' : ''}" data-a="calday" data-v="${day}">${d}${c ? `<i style="--c:${actOf(c).c}"></i>` : ''}</button>`;
      }
      months += `<div class="mini"><div class="mt">${new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(state.calY, m, 1))}</div><div class="mgrid">${cells}</div></div>`;
    }
    body = `<div class="year">${months}</div>`;
  }
  const cur = new Date();
  const isNow = state.calMode === 'month'
    ? state.calY === cur.getFullYear() && state.calM === cur.getMonth()
    : state.calY === cur.getFullYear();
  const title = state.calMode === 'month'
    ? new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(state.calY, state.calM, 1))
    : String(state.calY);
  return `
  <div class="top"><div><div class="small mute">All days & years</div><h1>Calendar</h1></div></div>
  <div class="modes" style="margin-top:2px">
    <button class="mpill${state.calMode === 'month' ? ' on' : ''}" data-a="calmode" data-v="month">${SVG('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3.5V7M16 3.5V7"/>')}Month</button>
    <button class="mpill${state.calMode === 'year' ? ' on' : ''}" data-a="calmode" data-v="year">${SVG('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10 4v16M16 10v10"/>')}Year</button>
  </div>
  <div class="row" style="margin-top:10px">
    <button class="ib" data-a="calprev" aria-label="Back">${CH('M15 5l-7 7 7 7')}</button>
    <button class="ppill" data-a="calnow" style="flex:1;justify-content:center">${title}</button>
    <button class="ib" data-a="calnext" aria-label="Forward">${CH('M9 5l7 7-7 7')}</button>
  </div>
  ${body}
  ${isNow ? '' : `<div class="row" style="margin-top:12px"><button class="btn pri" data-a="calnow" style="flex:1;padding:14px;border-radius:16px">Current period</button></div>`}`;
}
