import { pie, toItems } from '../charts';
import { fmt, hm, dayTitle, dayDate } from '../dates';
import { icon, ico, X, SVG, TRASH } from '../icons';
import { adherence, stats } from '../logic';
import { actOf, subOf, state } from '../state';
import { UNCAT } from '../constants';
import { esc } from '../util';
import type { StatsResult } from '../types';

/** Legend rows used in the day summary. */
export function legendRows(st: StatsResult): string {
  const ids = [...new Set([...Object.keys(st.P), ...Object.keys(st.A)])]
    .sort((a, b) => ((st.A[b] ?? 0) + (st.P[b] ?? 0)) - ((st.A[a] ?? 0) + (st.P[a] ?? 0)));
  if (!ids.length) return '';
  return `<div class="legend"><div class="lg lgh"><span></span><span></span><span class="t">plan</span><span class="t">actual</span></div>${ids.map(id => `<div class="lg">${ico(actOf(id))}<span>${esc(actOf(id).n)}</span><span class="t">${st.P[id] ? esc(hm(st.P[id])) : '—'}</span><span class="t"><b>${st.A[id] ? esc(hm(st.A[id])) : '—'}</b></span></div>`).join('')}</div>`;
}

/** New / edit entry sheet. */
export function sheetView(anim: boolean): string {
  const s = state.sheet;
  if (!s) return '';
  const edit = !!s.id;
  const isPlan = edit && s.track === 'plan';
  // Current status of the edited plan, for the planned-style control.
  const pstat = isPlan ? state.blocks.find(b => b.id === s.id)?.status ?? 'none' : 'none';
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Entry"><div class="grab"></div>
    <div class="row"><h2 style="font-size:20px">${edit ? 'Edit entry' : 'New entry'}</h2><span class="sp"></span><button class="ib" style="background:var(--soft)" data-a="shclose" aria-label="Close">${X}</button></div>
    <div class="seg" style="margin-top:12px"><button class="${s.track === 'plan' ? 'on' : ''}" data-a="shtrack" data-v="plan">Plan</button><button class="${s.track === 'actual' ? 'on' : ''}" data-a="shtrack" data-v="actual">Actual</button></div>
    <label class="f" for="sh-name">Name</label>
    <input type="text" id="sh-name" value="${esc(s.name)}" placeholder="${esc((subOf(s.act, s.sub) ?? actOf(s.act)).n)}" maxlength="40">
    <label class="f">Activity</label>
    <div class="chips wrap">${[...state.acts.filter(a => !a.arch || a.id === s.act), actOf(UNCAT)].map(a => `<button class="chip${s.act === a.id ? ' on' : ''}" style="--c:${a.c}" data-a="shact" data-id="${a.id}">${ico(a)}${esc(a.n)}</button>`).join('')}</div>
    ${(actOf(s.act).subs ?? []).some(x => !x.arch || x.id === s.sub) ? `<label class="f">Subcategory</label>
    <div class="chips wrap"><button class="chip${!s.sub ? ' on' : ''}" style="--c:${actOf(s.act).c}" data-a="shsub">${ico({ c: actOf(s.act).c, i: actOf(s.act).i })}None</button>${(actOf(s.act).subs ?? []).filter(x => !x.arch || x.id === s.sub).map(x => `<button class="chip${s.sub === x.id ? ' on' : ''}" style="--c:${actOf(s.act).c}" data-a="shsub" data-id="${x.id}"><span class="ico" style="--c:${actOf(s.act).c}">${icon(x.i)}</span>${esc(x.n)}</button>`).join('')}</div>` : ''}
    <div class="two"><div><label class="f" for="sh-start">Start</label><input type="time" id="sh-start" step="600" value="${fmt(s.start)}"></div>
    <div><label class="f" for="sh-end">End</label><input type="time" id="sh-end" step="600" value="${s.end >= 1440 ? '00:00' : fmt(s.end)}"></div></div>
    <div class="row" style="margin-top:20px"><button class="btn pri" style="width:100%;padding:14px;border-radius:16px" data-a="shsave">Save</button></div>
    ${edit ? `<div class="gacts" style="margin-top:8px"><button class="btn dng gact" data-a="shdel" aria-label="Delete entry">${SVG(TRASH)}Delete</button>${isPlan ? `<button class="btn pri gact" data-a="shdone" aria-label="Mark done and record as planned">✓ As planned</button><button class="btn gact" data-a="shadj" aria-label="Log actual with adjustments">✎ Adjust</button><button class="btn gact" data-a="shskip" aria-label="Mark as skipped">✕ Skip</button>` : ''}</div>` : ''}
    ${isPlan ? `<div class="seg" style="margin-top:8px">${(['skipped', 'none', 'done'] as const).map(v => `<button class="${pstat === v ? 'on' : ''}" data-a="shstyle" data-v="${v}" aria-label="Planned style ${v}">${v === 'done' ? '✓ Stick' : v === 'skipped' ? '✕ Crossed' : 'Still going'}</button>`).join('')}</div>` : ''}</div></div>`;
}

/** Day summary ("Close day") sheet. */
export function closeView(anim: boolean): string {
  const d = state.day;
  const st = stats(state.blocks, state.timers, [d]);
  const pct = st.plan ? Math.round((st.match / st.plan) * 100) : 0;
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Day summary"><div class="grab"></div>
    <div class="row"><div><div class="small mute">${dayTitle(d)}, ${dayDate(d)}</div><h2 style="font-size:22px">Day summary</h2></div><span class="sp"></span><button class="ib" style="background:var(--soft)" data-a="clclose" aria-label="Close">${X}</button></div>
    <div class="pies three" style="margin-top:12px">
      ${pie(toItems(st.P), hm(st.plan), 'plan', 'plan')}
      ${pie(toItems(st.A), hm(st.act), 'actual', 'actual')}
      ${pie(adherence(st), pct + '%', 'on plan', 'matched')}
    </div>
    <div class="stat"><div><b>${esc(hm(st.match))}</b><span class="small mute">on plan</span></div><div><b>${esc(hm(Math.max(0, st.plan - st.match)))}</b><span class="small mute">missed</span></div><div><b>${esc(hm(Math.max(0, st.act - st.match)))}</b><span class="small mute">unplanned</span></div></div>
    ${legendRows(st)}
    <div style="margin-top:16px"><button class="btn pri" style="width:100%;padding:14px;border-radius:16px" data-a="clsave">Close day</button></div></div></div>`;
}
