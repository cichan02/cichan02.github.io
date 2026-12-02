import { donut } from '../charts';
import { hm, lastDays, TODAY } from '../dates';
import { CH, icon, iconKeys, ico, X } from '../icons';
import { stats } from '../logic';
import { state } from '../state';
import { SW } from '../constants';
import { esc } from '../util';

export function actsView(): string {
  const week = stats(state.blocks, state.timers, lastDays(TODAY(), 7));
  const cur = { c: state.newColor, i: state.newIcon };
  // Custom color swatch: native <input type="color">, shown only as a
  // fallback color until the value is a valid #rrggbb hex.
  const inPalette = SW.includes(state.newColor);
  const pickerColor = /^#[0-9a-fA-F]{6}$/.test(state.newColor) ? state.newColor : SW[0] ?? '#3B7BF6';
  return `
  <div class="top"><div><div class="small mute">Activities & goals</div><h1>Settings</h1></div></div>
  <div class="card" style="padding-top:6px;padding-bottom:6px">${state.acts.map(a => {
    const done = week.A[a.id] ?? 0, goal = (state.goals[a.id] ?? 0) * 60;
    const items = goal
      ? [{ l: 'Done', v: Math.min(done, goal), c: a.c }, { l: 'Left', v: Math.max(0, goal - done), c: 'var(--line)' }]
      : [{ l: a.n, v: done || 0, c: a.c }];
    const pct = goal ? Math.min(Math.round((done / goal) * 100), 999) : null;
    return `<div class="al"><div class="ring">${donut(items, '', '').replace(/<text[^>]*>.*?<\/text>/g, '')}${ico(a)}</div>
    <button class="anm" data-a="opact" data-id="${a.id}" aria-label="Open ${esc(a.n)} subcategories"><b>${esc(a.n)}</b>${(a.subs ?? []).length ? `<span class="scount">${(a.subs ?? []).filter(s => !s.arch).length}</span>` : ''}<div class="small mute">7 days: ${esc(hm(done))}${goal ? ` of ${esc(hm(goal))} · ${pct}%` : ''}</div></button>
    <div class="row"><input class="goal" type="number" min="0" max="168" step="0.5" inputmode="decimal" id="goal-${a.id}" value="${state.goals[a.id] ?? ''}" placeholder="h/wk" aria-label="Weekly goal in hours: ${esc(a.n)}"><button class="ib" style="background:var(--soft);color:var(--acc)" data-a="addsubopen" data-id="${a.id}" aria-label="Add subcategory">${CH('M12 5v14M5 12h14')}</button><button class="ib" style="background:var(--soft)" data-a="delact" data-id="${a.id}" aria-label="Delete">${X}</button></div></div>
    ${state.openAct === a.id ? `<div class="subs">${(a.subs ?? []).map(s => `<div class="subr${s.arch ? ' arch' : ''}"><span class="ico" style="--c:${a.c}">${icon(s.i)}</span><span class="nm">${esc(s.n)}</span><span class="sp"></span><button class="sact" data-a="archsub" data-act="${a.id}" data-id="${s.id}" aria-label="${s.arch ? 'Unarchive' : 'Archive'}">${CH(s.arch ? 'M12 19V7M8 10l4-4 4 4M5 21h14' : 'M3 5h18M5 5v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V5M10 11h4')}</button><button class="sact danger" data-a="delsub" data-act="${a.id}" data-id="${s.id}" aria-label="Delete">${X}</button></div>`).join('') || '<div class="small mute" style="padding:6px 0">No subcategories yet — tap + to add one.</div>'}
      ${state.newSubFor === a.id ? `<div class="nsrow"><button class="ib" style="background:var(--soft)" data-a="sicon" aria-label="Cycle icon">${icon(state.newSubIcon)}</button><input id="ns-name" placeholder="e.g. Meat & Fish" maxlength="24"><button class="btn pri" data-a="addsub">Add</button></div>` : ''}
    </div>` : ''}`;
  }).join('')}</div>
  <div class="card"><h2>New activity</h2>
    <div class="row" style="margin-top:10px"><span class="ico lg2" style="--c:${esc(cur.c)}">${icon(cur.i)}</span><input type="text" id="na-name" placeholder="e.g. Reading" value="${esc(state.newName)}" maxlength="24"></div>
    <div class="ip" style="--c:${esc(state.newColor)}">${iconKeys().map(k => `<button class="${state.newIcon === k ? 'on' : ''}" data-a="nicon" data-v="${k}" aria-label="Icon ${k}">${icon(k)}</button>`).join('')}</div>
    <div class="sw">${SW.map(c => `<button style="--c:${c}" class="${state.newColor === c ? 'on' : ''}" data-a="ncolor" data-v="${c}" aria-label="Color ${c}"></button>`).join('')}<label class="swc${inPalette ? '' : ' on'}" id="na-color-sw" style="--c:${esc(pickerColor)}" title="Custom color"><input type="color" id="na-color" value="${esc(pickerColor)}" aria-label="Custom color"></label></div>
    <div style="margin-top:14px"><button class="btn pri" data-a="addact" style="width:100%;padding:13px;border-radius:14px">Add</button></div></div>
  <div class="card"><h2>Data</h2>
    <div class="row" style="gap:8px;margin-top:10px">
      <button class="btn pri" data-a="expdata" style="flex:1;padding:12px;border-radius:14px">Export backup</button>
      <label class="btn" style="flex:1;padding:13px;border-radius:14px;text-align:center">Import<input type="file" id="impfile" accept=".json,application/json" style="display:none"></label>
    </div>
    <button class="btn dng" data-a="resetall" style="width:100%;margin-top:8px;padding:12px;border-radius:14px">Reset all data</button>
    <div class="small mute" style="margin-top:8px">Data lives on this device. Export a backup regularly.</div></div>`;
}
