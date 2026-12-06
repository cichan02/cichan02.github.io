import { icon, iconKeys, ico, X, CH, SVG, TRASH } from '../icons';
import { actOf, subOf, state } from '../state';
import { SW } from '../constants';
import { esc } from '../util';
import { sheetColor, sheetEntries } from './settings';
import type { GoalPeriod, GoalSheet } from '../types';

const PERIOD_LABEL: Record<GoalPeriod, string> = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' };

/** Category / subcategory editor sheet (create or edit). */
export function catEditSheet(anim: boolean): string {
  const cs = state.cs;
  if (!cs) return '';
  const isParent = cs.kind === 'parent';
  const edit = !!cs.id;
  const title = isParent ? (edit ? 'Category' : 'New category') : (edit ? 'Subcategory' : 'New subcategory');
  const ok = !!(cs.title.trim()) && (isParent || !!cs.parent);
  const color = sheetColor();
  // Custom color swatch: valid #rrggbb keeps its value, otherwise palette fallback.
  const inPalette = isParent && SW.includes(cs.color);
  const pickerColor = /^#[0-9a-fA-F]{6}$/.test(cs.color) ? cs.color : SW[0] ?? '#3B7BF6';
  const parents = state.acts.filter(a => !a.arch || a.id === cs.parent);
  const n = sheetEntries();
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="${title}"><div class="grab"></div>
    <div class="psh-hdr"><button class="ib" style="background:var(--soft)" data-a="csclose" aria-label="Close">${X}</button><div class="psh-t">${title}</div><button class="ib csv${ok ? '' : ' off'}" data-a="cssave" aria-label="Save"${ok ? '' : ' disabled'}>${CH('M5 13l4 4 10-11')}</button></div>
    ${isParent ? '' : `<label class="f">Parent category</label>
    <div class="chips wrap">${parents.map(p => `<button class="chip${p.id === cs.parent ? ' on' : ''}" style="--c:${p.c}" data-a="csmove" data-id="${p.id}">${ico(p)}${esc(p.n)}</button>`).join('')}</div>`}
    <label class="f" for="cs-title">Title</label>
    <input type="text" id="cs-title" value="${esc(cs.title)}" maxlength="24" placeholder="e.g. Reading">
    <button class="crow" data-a="csicopen" aria-label="Choose icon"><span>Icon</span><span class="sp"></span><span class="rico" style="--c:${esc(color)}">${icon(cs.icon)}</span></button>
    ${cs.iconOpen ? `<div class="ip" style="--c:${esc(color)}">${iconKeys().map(k => `<button class="${cs.icon === k ? 'on' : ''}" data-a="csicon" data-v="${k}" aria-label="Icon ${k}">${icon(k)}</button>`).join('')}</div>` : ''}
    ${isParent ? `<button class="crow" data-a="cscopen" aria-label="Choose colour"><span>Colour</span><span class="sp"></span><span class="cdot" id="cs-dot" style="--c:${esc(color)}"></span></button>
    ${cs.colorOpen ? `<div class="sw">${SW.map(c => `<button style="--c:${c}" class="${cs.color === c ? 'on' : ''}" data-a="cscolor" data-v="${c}" aria-label="Color ${c}"></button>`).join('')}<label class="swc${inPalette ? '' : ' on'}" id="cs-color-sw" style="--c:${esc(pickerColor)}" title="Custom color"><input type="color" id="cs-color" value="${esc(pickerColor)}" aria-label="Custom color"></label></div>` : ''}` : ''}
    <div class="archc"><div class="row" style="align-items:flex-start"><div><b>Archive</b><div class="small mute" style="margin-top:2px">An archived category disappears from the list of available ones, but its entry history is preserved</div></div><span class="sp"></span><button class="tgl${cs.arch ? ' on' : ''}" data-a="csarch" role="switch" aria-checked="${cs.arch}" aria-label="Archive"><i></i></button></div></div>
    ${edit ? `<div class="row" style="margin-top:18px"><button class="ib dngb" data-a="csdel" aria-label="Delete ${title}">${SVG(TRASH)}</button><span class="sp"></span><span class="small mute">Entries: ${n}</span></div>` : ''}
  </div></div>`;
}

/** Human name of what a goal sheet currently tracks. */
function goalTarget(gs: GoalSheet): string {
  return gs.act ? (subOf(gs.act, gs.sub)?.n ?? actOf(gs.act).n) : 'every category';
}

/** Goal editor sheet (create or edit) — mockups 2, 3, 4-x, 5. */
export function goalSheet(anim: boolean): string {
  const gs = state.gs;
  if (!gs) return '';
  const edit = !!gs.id;
  const title = edit ? 'Edit goal' : 'New goal';
  const limit = Number(gs.limit);
  const ok = !!(gs.title.trim()) && Number.isFinite(limit) && limit > 0;
  const color = gs.color;
  const inPalette = SW.includes(color);
  const pickerColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : SW[0] ?? '#3B7BF6';
  const parents = state.acts.filter(a => !a.arch || a.id === gs.act);
  const subs = gs.act ? (actOf(gs.act).subs ?? []).filter(x => !x.arch || x.id === gs.sub) : [];
  const parentC = gs.act ? actOf(gs.act).c : '#8E96A3';
  const parentI = gs.act ? actOf(gs.act).i : 'crown';
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="${title}"><div class="grab"></div>
    <div class="psh-hdr"><button class="ib" style="background:var(--soft)" data-a="gsclose" aria-label="Close">${X}</button><div class="psh-t">${title}</div><button class="ib csv${ok ? '' : ' off'}" data-a="gssave" aria-label="Save"${ok ? '' : ' disabled'}>${CH('M5 13l4 4 10-11')}</button></div>
    <label class="f">Category</label>
    <div class="chips wrap"><button class="chip${gs.act === null ? ' on' : ''}" style="--c:#8E96A3" data-a="gsact">${ico({ c: '#8E96A3', i: 'crown' })}All categories</button>${parents.map(p => `<button class="chip${gs.act === p.id ? ' on' : ''}" style="--c:${p.c}" data-a="gsact" data-id="${p.id}">${ico(p)}${esc(p.n)}</button>`).join('')}</div>
    ${gs.act && subs.length ? `<label class="f">Subcategory</label>
    <div class="chips wrap"><button class="chip${!gs.sub ? ' on' : ''}" style="--c:${parentC}" data-a="gssub">${ico({ c: parentC, i: parentI })}Whole category</button>${subs.map(x => `<button class="chip${gs.sub === x.id ? ' on' : ''}" style="--c:${parentC}" data-a="gssub" data-id="${x.id}"><span class="ico" style="--c:${parentC}">${icon(x.i)}</span>${esc(x.n)}</button>`).join('')}</div>` : ''}
    <label class="f">Repeat period</label>
    <div class="seg">${(['day', 'week', 'month', 'year'] as const).map(p => `<button class="${gs.period === p ? 'on' : ''}" data-a="gsperiod" data-v="${p}">${PERIOD_LABEL[p]}</button>`).join('')}</div>
    <label class="f" for="gs-limit">Limit, hours per period</label>
    <div class="lim"><input type="number" id="gs-limit" min="0.5" step="0.5" inputmode="decimal" value="${esc(gs.limit)}"><span class="u">h</span></div>
    <label class="f" for="gs-title">Title</label>
    <input type="text" id="gs-title" value="${esc(gs.title)}" maxlength="24" placeholder="e.g. Deep work">
    <button class="crow" data-a="gsicopen" aria-label="Choose icon"><span>Icon</span><span class="sp"></span><span class="rico" style="--c:${esc(color)}">${icon(gs.icon)}</span></button>
    ${gs.iconOpen ? `<div class="ip" style="--c:${esc(color)}">${iconKeys().map(k => `<button class="${gs.icon === k ? 'on' : ''}" data-a="gsicon" data-v="${k}" aria-label="Icon ${k}">${icon(k)}</button>`).join('')}</div>` : ''}
    <button class="crow" data-a="gscopen" aria-label="Choose colour"><span>Colour</span><span class="sp"></span><span class="cdot" id="gs-dot" style="--c:${esc(color)}"></span></button>
    ${gs.colorOpen ? `<div class="sw">${SW.map(c => `<button style="--c:${c}" class="${color === c ? 'on' : ''}" data-a="gscolor" data-v="${c}" aria-label="Color ${c}"></button>`).join('')}<label class="swc${inPalette ? '' : ' on'}" id="gs-color-sw" style="--c:${esc(pickerColor)}" title="Custom color"><input type="color" id="gs-color" value="${esc(pickerColor)}" aria-label="Custom color"></label></div>` : ''}
    ${edit ? `<div class="row" style="margin-top:18px"><button class="ib dngb" data-a="gsdel" aria-label="Delete ${title}">${SVG(TRASH)}</button><span class="sp"></span><span class="small mute">Tracks ${esc(goalTarget(gs))}</span></div>` : ''}
  </div></div>`;
}
