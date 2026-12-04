import { bigDonut, donut, planFactRows, toItems } from '../charts';
import { hm, parseKey, pad, shift, TODAY, weekStartOf } from '../dates';
import { CH, SVG } from '../icons';
import { adherence, calInfo, ovAct, periodDays, stats } from '../logic';
import { actOf, state } from '../state';
import { esc } from '../util';
import type { Period } from '../types';

/** Encode a period into a compact data-v value for quick chips. */
export const enc = (p: Period): string =>
  p.t === 'day' ? 'd:' + p.day
  : p.t === 'week' ? 'w:' + p.day
  : p.t === 'month' ? 'm:' + p.y + '-' + pad(p.m + 1)
  : p.t === 'year' ? 'y:' + p.y
  : p.t === 'range' ? 'r' + p.n
  : '';

/** Whether `p` is the currently selected period. */
export const periodIs = (p: Period): boolean => {
  const c = state.period;
  if (p.t !== c.t) return false;
  switch (p.t) {
    case 'day': return c.t === 'day' && p.day === c.day;
    case 'week': return c.t === 'week' && p.day === c.day;
    case 'month': return c.t === 'month' && p.y === c.y && p.m === c.m;
    case 'year': return c.t === 'year' && p.y === c.y;
    case 'range': return c.t === 'range' && p.n === c.n;
    case 'custom': return c.t === 'custom' && p.start === c.start && p.end === c.end;
    case 'all': return true;
  }
};

export function reviewView(): string {
  const days = periodDays(state.blocks, state.period);
  const stAll = stats(state.blocks, state.timers, days);
  // Category focus (tap a breakdown segment): everything below uses the filtered stats.
  const rcat = state.rcat;
  const rcatTimers = rcat
    ? Object.fromEntries(Object.entries(state.timers).filter(([, t]) => t.act === rcat))
    : state.timers;
  const st = rcat
    ? stats(state.blocks.filter(b => b.act === rcat), rcatTimers, days)
    : stAll;
  const pct = st.plan ? Math.round((st.match / st.plan) * 100) : 0;
  const adh = adherence(st);
  const ids = [...new Set([...Object.keys(st.P), ...Object.keys(st.A)])];
  const rows = ids.map(id => ({ id, p: st.P[id] ?? 0, a: st.A[id] ?? 0 })).sort((x, y) => (y.p + y.a) - (x.p + x.a));
  const worst = rows.filter(r => r.p > 0)
    .map(r => ({ ...r, lost: r.p - ovAct(state.blocks, state.timers, days, r.id) }))
    .sort((x, y) => y.lost - x.lost)[0];
  const cur = new Date();
  const wk2 = (d: string): string =>
    new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(parseKey(d));
  const firstYear = state.blocks.length
    ? +state.blocks.reduce((m, b) => (b.day < m ? b.day : m), state.blocks[0]?.day ?? TODAY()).slice(0, 4)
    : cur.getFullYear();
  const yearChips = (): Array<[string, Period]> => {
    const out: Array<[string, Period]> = [];
    for (let y = firstYear; y <= cur.getFullYear(); y++) out.push([String(y), { t: 'year', y }]);
    return out;
  };
  const p = state.period;
  let quick: Array<[string, Period]>;
  if (p.t === 'month') {
    quick = Array.from({ length: 12 }, (_, m) => [
      new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(p.y, m, 1)),
      { t: 'month', y: p.y, m } satisfies Period
    ]);
  } else if (p.t === 'year') {
    quick = yearChips();
  } else if (p.t === 'day') {
    const d = parseKey(p.day), y = d.getFullYear(), m = d.getMonth(), dim = new Date(y, m + 1, 0).getDate();
    quick = Array.from({ length: dim }, (_, i) => [
      new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(y, m, i + 1)),
      { t: 'day', day: `${y}-${pad(m + 1)}-${pad(i + 1)}` } satisfies Period
    ]);
  } else if (p.t === 'week') {
    const y = parseKey(p.day).getFullYear();
    const weeks = [...new Set(
      Object.keys(calInfo(state.blocks)).filter(dd => dd.startsWith(String(y))).map(weekStartOf)
    )].sort();
    quick = weeks.length
      ? weeks.map(ws => [`${wk2(ws)} – ${wk2(shift(ws, 6))}`, { t: 'week', day: ws } satisfies Period])
      : [[String(y), { t: 'year', y } satisfies Period]];
  } else if (p.t === 'range') {
    quick = [7, 14, 30, 90, 365].map(n => [`Last ${n} days`, { t: 'range', n } satisfies Period]);
  } else {
    quick = yearChips();
  }
  const empty = !stAll.plan && !stAll.act;
  const body = empty
    ? `<div class="card" style="padding:30px 16px;text-align:center"><div class="mute">No entries in this period yet.</div></div>`
    : state.rmode === 'breakdown'
      ? `<div class="card" style="padding-top:22px">${bigDonut(toItems(stAll.A), rcat)}
          <div class="tot"><span>Σ</span><span>${esc(rcat ? actOf(rcat).n : 'All Logged')}</span><b>${esc(hm(st.act))}</b></div>
          <div class="small mute" style="text-align:right;margin-top:2px">planned ${esc(hm(st.plan))} · on plan ${pct}%${rcat ? ` · <button class="lnk" data-a="rcat" data-v="">all categories</button>` : ''}</div>
          <div class="small mute" style="text-align:center;margin-top:8px">Tap a segment to focus a category · tap again for all</div>
        </div>
        <div class="card">${planFactRows(st, rcat ? 'No entries for this category in this period yet.' : 'No entries in this period yet.')}
          <div class="small mute" style="margin-top:12px">Colored bar — actual, black mark — plan.</div></div>`
      : `<div class="card"><h2>Compare</h2><div class="pies" style="grid-template-columns:150px 1fr;align-items:center;margin-top:6px">
          <div class="pie">${donut(adh, pct + '%', 'on plan')}</div>
          <div>${adh.map(i => `<div class="lg" style="grid-template-columns:12px 1fr auto"><span class="dot" style="background:${i.c}"></span><span>${esc(i.l)}</span><span class="t"><b>${esc(hm(i.v))}</b></span></div>`).join('')}</div>
        </div>${worst && worst.lost > 0 ? `<div class="small mute" style="margin-top:10px">Most often off-plan: <b style="color:var(--ink)">${esc(actOf(worst.id).n)}</b>, ${esc(hm(worst.lost))} lost in this period.</div>` : ''}</div>
        <div class="card">${planFactRows(st, 'No entries in this period yet.')}
          <div class="small mute" style="margin-top:12px">Colored bar — actual, black mark — plan.</div></div>`;
  const PI = '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15.5 3.6A9 9 0 0 1 20.4 8.5H15.5z"/>';
  const BA = '<path d="M5 20v-8M12 20V5M19 20v-5"/>';
  return `
  <div class="modes">
    <button class="mpill${state.rmode === 'breakdown' ? ' on' : ''}" data-a="rmode" data-v="breakdown">${SVG(PI)}Breakdown</button>
    <button class="mpill${state.rmode === 'compare' ? ' on' : ''}" data-a="rmode" data-v="compare">${SVG(BA)}Compare</button>
  </div>
  <div class="qrow-wrap">
    <button class="ppill" data-a="popen">Period ${CH('M9 6l6 6-6 6')}</button>
    <div class="qrow">${quick.map(([l, q]) => `<button class="qp${periodIs(q) ? ' on' : ''}" data-a="pper" data-v="${enc(q)}">${esc(l)}</button>`).join('')}</div>
  </div>
  ${body}`;
}
