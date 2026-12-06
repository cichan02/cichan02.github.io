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

/** "How did the plan go?" — every plan entry of the day with its status;
 *  unconfirmed ones on open days carry the As planned / Adjust / Skip buttons. */
function confirmCards(day: string): string {
  const plans = getBlocks(state.blocks, day, 'plan', state.timers);
  if (!plans.length) return '';
  const open = !state.closed[day];
  const rows = plans.map(p => {
    const st = p.status === 'done' ? ' · ✓ done' : p.status === 'skipped' ? ' · ✕ skipped' : '';
    const btns = open && !p.status
      ? `<div class="btns"><button class="btn pri" data-a="aspl" data-id="${p.id}">As planned</button><button class="btn" data-a="adj" data-id="${p.id}">Adjust</button><button class="btn" data-a="skip" data-id="${p.id}">Skip</button></div>`
      : '';
    return `<div class="cfc"><div class="row">${ico(actOf(p.act))}<div><b>${esc(blockName(p))}</b><div class="small mute">${fmt(p.start)}–${fmtE(p.end)}${st}</div></div></div>${btns}</div>`;
  }).join('');
  return `<div class="card"><h2>How did the plan go?</h2><div class="cf">${rows}</div></div>`;
}

export function todayView(): string {
  const d = state.day;
  return `
  <div class="top"><div><div class="small mute">${dayDate(d)}</div><h1>${dayTitle(d)}</h1></div><span class="sp"></span>
    ${d !== TODAY() ? '<button class="ppill" data-a="goto">Today</button>' : ''}
    <button class="ib" data-a="prev" aria-label="Previous day">${CH('M15 5l-7 7 7 7')}</button>
    <button class="ib" data-a="next" aria-label="Next day">${CH('M9 5l7 7-7 7')}</button></div>
  ${timeline(d)}
  ${confirmCards(d)}
  <div class="row" style="margin-top:12px"><button class="btn pri" data-a="close" style="flex:1;padding:14px;border-radius:16px">${state.closed[d] ? 'Day closed · summary' : 'Close day'}</button></div>`;
}
