import { calInfo, domC } from '../logic';
import { actOf, state } from '../state';
import { TODAY } from '../dates';
import { CH } from '../icons';
import { goalsSection } from './goals';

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
  const y = state.calY, m = state.calM;
  const body = `<div class="card">${monthGrid(y, m, info, todayK, '', 'calday')}
      <div class="small mute" style="margin-top:10px;text-align:center">Ring — plan, dot — actual, color — top activity</div></div>`;
  const cur = new Date();
  const isNow = y === cur.getFullYear() && m === cur.getMonth();
  const title = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date(y, m, 1));
  return `
  <div class="top"><div><div class="small mute">Days & months</div><h1>Plan</h1></div></div>
  <div class="row" style="margin-top:10px">
    <button class="ib" data-a="calprev" aria-label="Back">${CH('M15 5l-7 7 7 7')}</button>
    <button class="ppill" data-a="calnow" style="flex:1;justify-content:center">${title}</button>
    <button class="ib" data-a="calnext" aria-label="Forward">${CH('M9 5l7 7-7 7')}</button>
  </div>
  ${body}
  ${isNow ? '' : `<div class="row" style="margin-top:12px"><button class="btn pri" data-a="calnow" style="flex:1;padding:14px;border-radius:16px">Current month</button></div>`}
  ${goalsSection()}`;
}
