import { CH, icon, ico, SVG } from '../icons';
import { countEntries } from '../logic';
import { state } from '../state';
import { esc } from '../util';

const CHEV_R = 'M9 6l6 6-6 6';
const CHEV_D = 'M6 9l6 6 6-6';
const PLUS = 'M12 5v14M5 12h14';
const GRIP = 'M4 9h16M4 15h16';

/** Main settings screen: categories drill-down + backup + reset. */
function settingsMain(): string {
  return `
  <div class="top"><div><div class="small mute">Data, categories & goals</div><h1>Settings</h1></div></div>
  <div class="card lst">
    <button class="mrow" data-a="cats"><span class="mico">${SVG('<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>')}</span><span class="mnl">Categories</span><span class="sp"></span><span class="chev">${CH(CHEV_R)}</span></button>
  </div>
  <div class="card lst">
    <button class="mrow acc" data-a="expdata"><span class="mico">${SVG('<path d="M12 15V4M8 8l4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>')}</span><span class="mnl">Export backup</span></button>
    <label class="mrow acc"><span class="mico">${SVG('<path d="M12 4v11M8 11l4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>')}</span><span class="mnl">Import backup</span><input type="file" id="impfile" accept=".json,application/json" hidden></label>
  </div>
  <div class="card">
    <button class="btn dng" data-a="resetall" style="width:100%;padding:12px;border-radius:14px">Reset all data</button>
    <div class="small mute" style="margin-top:8px">Data lives on this device. Export a backup regularly.</div>
  </div>`;
}

/** One subcategory row inside an expanded parent. */
function subRow(parentColor: string, actId: string, s: { id: string; n: string; i: string; arch: boolean }): string {
  return `<button class="subrow" data-a="sedit" data-act="${actId}" data-id="${s.id}" aria-label="Edit ${esc(s.n)}">
    <span class="ico" style="--c:${parentColor}">${icon(s.i)}</span>
    <span class="nm${s.arch ? ' arch' : ''}">${esc(s.n)}</span></button>`;
}

/** Categories screen: parent list with expand, add-sub and drag reorder. */
function catsView(): string {
  const open = state.catOpen;
  const rows = state.acts.map(a => {
    const isOpen = open === a.id;
    return `<div class="catrow" data-catrow="${a.id}">
      <button class="anm catnm" data-a="cedit" data-id="${a.id}" aria-label="Edit ${esc(a.n)}">${ico(a)}<span class="nm${a.arch ? ' arch' : ''}">${esc(a.n)}</span></button>
      <button class="catb${isOpen ? ' on' : ''}" data-a="catx" data-id="${a.id}" aria-label="${isOpen ? 'Hide' : 'Show'} subcategories of ${esc(a.n)}">${CH(isOpen ? CHEV_D : CHEV_R)}</button>
      <button class="catb plus" data-a="snew" data-id="${a.id}" aria-label="Add subcategory to ${esc(a.n)}">${CH(PLUS)}</button>
      <span class="dnd" aria-hidden="true">${CH(GRIP)}</span>
    </div>
    ${isOpen ? `<div class="subwrap">${a.subs.length ? a.subs.map(s => subRow(a.c, a.id, s)).join('') : '<div class="small mute" style="padding:4px 0 8px 36px">No subcategories yet — tap + to add one.</div>'}</div>` : ''}`;
  }).join('');
  return `
  <div class="top"><button class="ib" data-a="catsback" aria-label="Back to settings">${CH('M15 5l-7 7 7 7')}</button><div class="ctt">Categories</div><button class="ib" data-a="cnew" aria-label="New category">${CH(PLUS)}</button></div>
  <div class="card lst">${rows || '<div class="small mute" style="padding:10px 0">No categories yet — tap + to add one.</div>'}</div>
  <div class="small mute" style="margin:10px 6px 0">Tap a category to edit · drag ≡ to reorder · ▸ shows subcategories</div>`;
}

/** Settings tab: main screen or the categories drill-down. */
export function settingsView(): string {
  return state.cats ? catsView() : settingsMain();
}

/** Color shown by the editor for this sheet (subs inherit the parent color). */
export function sheetColor(): string {
  const cs = state.cs;
  if (!cs) return '';
  if (cs.kind === 'sub') return cs.parent ? state.acts.find(a => a.id === cs.parent)?.c ?? '#8E96A3' : '#8E96A3';
  return cs.color;
}

/** "Entries: N" usage counter for the editor sheet. */
export function sheetEntries(): number {
  const cs = state.cs;
  if (!cs?.id) return 0;
  if (cs.kind === 'parent') return countEntries(state.blocks, cs.id);
  return countEntries(state.blocks, cs.parent ?? '', cs.id);
}
