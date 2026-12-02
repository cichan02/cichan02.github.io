import { D0, D1, PX } from '../constants';
import { fmt, fmtE, dayTitle, dayDate, TODAY, nowMin, pad } from '../dates';
import { icon, ico, CH } from '../icons';
import { getBlocks } from '../logic';
import { actOf, blockName, subOf, state } from '../state';
import { esc } from '../util';

function timeline(day: string): string {
  const H = ((D1 - D0) / 10) * PX;
  let hrs = '';
  for (let h = D0 / 60; h < 24; h++) hrs += `<div class="hr" style="top:${((h * 60 - D0) / 10) * PX}px"><span>${pad(h)}</span></div>`;
  const col = (track: 'plan' | 'actual', list: ReturnType<typeof getBlocks>): string =>
    `<div class="col" data-track="${track}" style="height:${H}px">${list.map(b => {
      const a = actOf(b.act), sub = subOf(b.act, b.sub);
      const top = ((b.start - D0) / 10) * PX, h = ((b.end - b.start) / 10) * PX - 2;
      const cls = `blk ${track === 'plan' ? 'p' : 'a'}${b.status === 'skipped' ? ' sk' : ''}${b.live ? ' live' : ''}${b.id === state.pop ? ' pop' : ''}`;
      const mark = b.status === 'done' ? ' ✓' : b.status === 'skipped' ? ' ✕' : '';
      return `<button class="${cls}" data-a="edit" data-id="${b.id}" style="--c:${a.c};top:${top}px;height:${h}px"><div class="nm">${h >= 26 ? icon(sub ? sub.i : a.i) : ''}<span>${esc(blockName(b))}${mark}</span></div>${h > 38 ? `<div class="tm">${fmt(b.start)}–${fmtE(b.end)}</div>` : ''}</button>`;
    }).join('')}</div>`;
  let now = '';
  if (day === TODAY()) {
    const n = nowMin();
    if (n >= D0) now = `<div class="now" style="top:${((n - D0) / 10) * PX}px"></div>`;
  }
  return `<div class="tl" id="tl"><div class="tlh"><div></div><div>Plan</div><div>Actual</div></div>
  <div class="grid" style="height:${H}px"><div class="hrs">${hrs}</div><div></div>${col('plan', getBlocks(state.blocks, day, 'plan', state.timers))}${col('actual', getBlocks(state.blocks, day, 'actual', state.timers))}${now}</div></div>`;
}

/** "MM:SS" (or "H:MM:SS") left on the pomodoro countdown. */
export function pomClockText(): string {
  const p = state.pomodoro;
  const left = Math.max(0, (p ? p.endTs : 0) - Date.now());
  const s = Math.ceil(left / 1000);
  return `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}` : pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/** Per-activity recording chips + pomodoro countdown (countdown, not stopwatch). */
export function recordCard(): string {
  const p = state.pomodoro;
  const chips = state.acts.map(a => {
    const rec = state.timers[a.id];
    const on = !!rec;
    return `<button class="chip${on ? ' on' : ''}" style="--c:${a.c}" data-a="toggletimer" data-id="${a.id}" aria-label="${on ? 'Stop recording' : 'Record'} ${esc(a.n)}">${ico(a)}${esc(a.n)}${on ? '<span class="rec"></span>' : ''}</button>`;
  }).join('');
  const pom = p
    ? `<div class="row" style="margin-top:12px"><div><div class="small mute">${p.mode === 'focus' ? 'Focus' : 'Break'} · ${esc(actOf(p.act).n)}</div><div class="clock" id="pomclock">${pomClockText()}</div></div><span class="sp"></span><button class="btn dng" data-a="pomstop">Stop</button></div>`
    : `<div class="row" style="margin-top:12px"><div class="seg" style="flex:1">${[25, 5, 15].map(m => `<button class="${state.pomDur === m ? 'on' : ''}" data-a="pomdur" data-v="${m}">${m === 25 ? 'Focus' : m === 5 ? 'Break' : 'Long'} ${m}</button>`).join('')}</div><button class="btn pri" data-a="pomstart">Start</button></div>`;
  return `<div class="card tight"><div class="row" style="margin-bottom:10px"><b>Record</b><span class="sp"></span><span class="small mute">tap activity to start / stop</span></div>
  <div class="chips">${chips}</div>${pom}</div>`;
}

function recPlannedCard(): string {
  const hasPlan = state.blocks.some(b => b.day === state.day && b.track === 'plan');
  if (!hasPlan) return '';
  const sel = state.recPlannedAct;
  return `<div class="card tight"><div class="row" style="margin-bottom:10px"><b>Record as planned</b><span class="sp"></span><button class="btn pri" data-a="recplan">Record</button></div>
  <div class="chips">${state.acts.map(a => `<button class="chip${sel === a.id ? ' on' : ''}" style="--c:${a.c}" data-a="recact" data-id="${a.id}">${ico(a)}${esc(a.n)}</button>`).join('')}</div></div>`;
}

function confirmCards(day: string): string {
  const n = nowMin();
  const due = getBlocks(state.blocks, day, 'plan', state.timers)
    .filter(p => !p.status && (day < TODAY() || (day === TODAY() && p.end <= n)));
  if (!due.length) return '';
  const shown = due.slice(-3).reverse();
  return `<div class="card"><h2>How did the plan go?</h2><div class="cf">${shown.map(p => `
    <div class="cfc"><div class="row">${ico(actOf(p.act))}<div><b>${esc(blockName(p))}</b><div class="small mute">${fmt(p.start)}–${fmtE(p.end)}</div></div></div>
    <div class="btns"><button class="btn pri" data-a="aspl" data-id="${p.id}">As planned</button><button class="btn" data-a="adj" data-id="${p.id}">Adjust</button><button class="btn" data-a="skip" data-id="${p.id}">Skip</button></div></div>`).join('')}
    ${due.length > shown.length ? `<div class="small mute">and ${due.length - shown.length} more</div>` : ''}</div></div>`;
}

export function todayView(): string {
  const d = state.day;
  return `
  <div class="top"><div><div class="small mute">${dayDate(d)}</div><h1>${dayTitle(d)}</h1></div><span class="sp"></span>
    ${d !== TODAY() ? '<button class="ppill" data-a="goto">Today</button>' : ''}
    <button class="ib" data-a="prev" aria-label="Previous day">${CH('M15 5l-7 7 7 7')}</button>
    <button class="ib" data-a="next" aria-label="Next day">${CH('M9 5l7 7-7 7')}</button></div>
  ${timeline(d)}
  <div class="small mute" style="margin:8px 4px 0;text-align:center">Tap a column or drag to select a time range</div>
  ${d === TODAY() ? recordCard() : ''}
  ${recPlannedCard()}
  ${confirmCards(d)}
  <div class="row" style="margin-top:12px"><button class="btn pri" data-a="close" style="flex:1;padding:14px;border-radius:16px">${state.closed[d] ? 'Day closed · summary' : 'Close day'}</button></div>`;
}
