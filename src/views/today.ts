import { D0, D1, PX } from '../constants';
import { fmt, fmtE, dayTitle, dayDate, TODAY, nowMin, pad } from '../dates';
import { icon, CH } from '../icons';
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
      const cls = `blk ${track === 'plan' ? 'p' : 'a'}${b.status === 'done' ? ' dn' : ''}${b.status === 'skipped' ? ' sk' : ''}${b.live ? ' live' : ''}${b.id === state.pop ? ' pop' : ''}`;
      const mark = track === 'plan'
        ? (b.status === 'done' ? ' ✓' : b.status === 'skipped' ? ' ✕' : ' •')
        : '';
      const xout = track === 'plan' && b.status === 'skipped'
        ? '<svg class="xout" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 100 100M0 100 100 0"/></svg>'
        : '';
      return `<button class="${cls}" data-a="edit" data-id="${b.id}" style="--c:${a.c};top:${top}px;height:${h}px"><div class="nm">${h >= 26 ? icon(sub ? sub.i : a.i) : ''}<span>${esc(blockName(b))}${mark}</span></div>${h > 38 ? `<div class="tm">${fmt(b.start)}–${fmtE(b.end)}</div>` : ''}${xout}</button>`;
    }).join('')}</div>`;
  let now = '';
  if (day === TODAY()) {
    const n = nowMin();
    if (n >= D0) now = `<div class="now" style="top:${((n - D0) / 10) * PX}px"></div>`;
  }
  return `<div class="tl" id="tl"><div class="tlh"><div></div><div>Plan</div><div>Actual</div></div>
  <div class="grid" style="height:${H}px"><div class="hrs">${hrs}</div><div></div>${col('plan', getBlocks(state.blocks, day, 'plan', state.timers))}${col('actual', getBlocks(state.blocks, day, 'actual', state.timers))}${now}</div></div>`;
}

export function todayView(): string {
  const d = state.day;
  return `
  <div class="top"><div><div class="small mute">${dayDate(d)}</div><h1>${dayTitle(d)}</h1></div><span class="sp"></span>
    ${d !== TODAY() ? '<button class="ppill" data-a="goto">Today</button>' : ''}
    <button class="ib" data-a="prev" aria-label="Previous day">${CH('M15 5l-7 7 7 7')}</button>
    <button class="ib" data-a="next" aria-label="Next day">${CH('M9 5l7 7-7 7')}</button></div>
  ${timeline(d)}
  <div class="row" style="margin-top:12px"><button class="btn pri" data-a="close" style="flex:1;padding:14px;border-radius:16px">${state.closed[d] ? 'Day closed · summary' : 'Close day'}</button></div>`;
}
