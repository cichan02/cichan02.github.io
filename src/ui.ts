import { D0, PX, UNCAT } from './constants';
import { nowMin, TODAY } from './dates';
import { tabIcon } from './icons';
import { calInfo } from './logic';
import { collect, scheduleSave } from './storage';
import { state } from './state';
import { esc } from './util';
import type { SheetEntry, Tab } from './types';
import { todayView } from './views/today';
import { calendarView } from './views/calendar';
import { reviewView } from './views/report';
import { settingsView } from './views/settings';
import { goalsSection } from './views/goals';
import { sheetView, closeView } from './views/entry-sheet';
import { periodSheet } from './views/period-sheet';
import { catEditSheet, goalSheet } from './views/editors';

const appEl = document.getElementById('app');
const app: HTMLElement = appEl ?? document.body;

const TABS: Array<[Tab, string]> = [['today', 'Today'], ['calendar', 'Plan'], ['report', 'Report'], ['settings', 'Settings']];

/** Full-screen card shown when stored data failed validation. */
function corruptedView(): string {
  return `<div class="card" style="margin-top:60px;padding:26px 18px;text-align:center">
    <h2>Data problem detected</h2>
    <div class="small mute" style="margin:8px 0 14px">${esc(state.corrupted ?? 'Stored data is invalid')}<br>
    The stored copy was not touched and will not be overwritten. Import a backup or start fresh.</div>
    <div class="row" style="gap:8px;justify-content:center">
      <label class="btn pri" style="padding:12px 16px;border-radius:14px">Import backup<input type="file" id="impfile" accept=".json,application/json" style="display:none"></label>
      <button class="btn dng" data-a="resetall" style="padding:12px 16px;border-radius:14px">Start fresh</button>
    </div></div>`;
}

/** Scroll the horizontal `row` so `el` sits in the middle. */
function centerChip(el: Element | null): void {
  const row = el?.parentElement;
  if (!row) return;
  const rr = row.getBoundingClientRect(), sr = el.getBoundingClientRect();
  row.scrollLeft = Math.max(0, row.scrollLeft + (sr.left - rr.left) - (rr.width - sr.width) / 2);
}

/** Keep every selected chip centered in its horizontal scroll row. */
function centerChips(): void {
  document.querySelectorAll('.qrow .qp.on').forEach(el => centerChip(el));
}

/** Put the timeline back at its previous offset (or a sensible default). */
function restoreTlScroll(): void {
  const t = document.getElementById('tl');
  if (!t) return;
  if (state.scroll == null) {
    state.scroll = state.day === TODAY()
      ? Math.max(0, ((nowMin() - D0) / 10) * PX - 200)
      : (((420 - D0) / 10) * PX - 20);
  }
  t.scrollTop = state.scroll;
}

/** Markup of the current main view (no tab bar, no sheets). */
function viewBody(): string {
  return state.corrupted
    ? corruptedView()
    : state.tab === 'today' ? todayView()
    : state.tab === 'calendar' ? calendarView()
    : state.tab === 'report' ? reviewView()
    : settingsView();
}

function afterRender(): void {
  scheduleSave(collect(state));
  state.pop = null;
  centerChips();
  restoreTlScroll();
}

/** Whether a modal sheet (entry, summary, period, editors) is open. */
function sheetOpen(): boolean {
  return !!(state.sheet || state.closing || state.psheet || state.cs || state.gs);
}

/** Full re-render: view + tab bar + any open sheets. Data mutations use this. */
export function render(): void {
  const tl0 = document.getElementById('tl');
  if (tl0) state.scroll = tl0.scrollTop;
  const av = state.animView, as = state.animSheet;
  state.animView = false;
  state.animSheet = false;

  app.className = av ? 'anim' : '';
  // The bar is invisible behind an open sheet's backdrop anyway — not
  // rendering it removes the keyboard-viewport jump while typing.
  app.innerHTML = `<div class="view${av ? ' enter' : ''}">${viewBody()}</div>` +
    (sheetOpen() ? '' : `<nav class="tabs"><div>${TABS.map(([k, t]) => `<button class="${state.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${tabIcon(k)}${t}</button>`).join('')}</div></nav>`) +
    (state.sheet ? sheetView(as) : '') +
    (state.closing ? closeView(as) : '') +
    (state.psheet ? periodSheet() : '') +
    (state.cs ? catEditSheet(as) : '') +
    (state.gs ? goalSheet(as) : '');

  afterRender();
}

/** Scoped re-render: only the view subtree. Tab bar, sheets and their scroll
 *  state stay mounted. For UI-only state changes (period picks, expanders). */
export function renderView(): void {
  const tl0 = document.getElementById('tl');
  if (tl0) state.scroll = tl0.scrollTop;
  const view = app.querySelector<HTMLElement>('.view');
  if (!view) { render(); return; }
  view.outerHTML = `<div class="view">${viewBody()}</div>`;
  afterRender();
}

/** Scoped re-render: only the open sheet's subtree, its scroll preserved. */
export function renderSheet(): void {
  const bd = app.querySelector<HTMLElement>('.bd');
  if (!bd) { render(); return; }
  let fresh = '';
  if (state.sheet) fresh = sheetView(false);
  else if (state.gs) fresh = goalSheet(false);
  else if (state.cs) fresh = catEditSheet(false);
  else if (state.psheet) fresh = periodSheet();
  if (!fresh) { render(); return; }
  const sc = bd.querySelector<HTMLElement>('.sheet')?.scrollTop ?? 0;
  bd.outerHTML = fresh;
  const ns = app.querySelector<HTMLElement>('.bd .sheet');
  if (ns) ns.scrollTop = sc;
  scheduleSave(collect(state));
}

/** Scoped re-render of the goals section on the Plan tab. */
export function renderGoals(): void {
  const el = app.querySelector<HTMLElement>('#goals');
  if (!el) { renderView(); return; }
  el.outerHTML = goalsSection(calInfo(state.blocks));
  afterRender();
}

/** Drop every open sheet node at once (a pick applied from chips or sheet). */
export function removeSheets(): void {
  app.querySelectorAll('.bd').forEach(el => el.remove());
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
/** Persistent toast node — updated directly, never via render(). */
function toastEl(): HTMLElement {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  return el;
}

export function toast(m: string): void {
  const el = toastEl();
  el.textContent = m;
  el.classList.add('show');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2200);
}

export function openSheet(o: Partial<SheetEntry>): void {
  const first = state.acts.find(a => !a.arch)?.id ?? state.acts[0]?.id ?? UNCAT;
  state.sheet = Object.assign(
    { id: null, track: 'plan', day: state.day, start: 540, end: 570, name: '', act: first, sub: null, planId: null },
    o
  );
  state.animSheet = true;
  render();
}

let tabsMaskTimer: ReturnType<typeof setTimeout> | null = null;

/** Opaque tab bar for ~320ms: nothing moves under the glass during a swap. */
function maskTabs(): void {
  const tabs = document.querySelector('.tabs');
  if (!tabs) return;
  tabs.classList.add('solid');
  if (tabsMaskTimer !== null) clearTimeout(tabsMaskTimer);
  tabsMaskTimer = setTimeout(() => {
    document.querySelector('.tabs')?.classList.remove('solid');
    tabsMaskTimer = null;
  }, 320);
}

/** Switch view with the enter animation. */
export function switchView(): void {
  state.animView = true;
  state.scroll = null;
  // Swap the view and reset the page scroll in the SAME frame: the old
  // content is never painted at the new scroll position, so nothing moves
  // under the tab bar. (The old double-rAF split painted the old view
  // snapped to the top for two frames through the translucent bar — the
  // visible jump on every tab switch.)
  requestAnimationFrame(() => {
    render();
    window.scrollTo(0, 0);
    maskTabs();
  });
}

/**
 * Dismiss the open bottom sheet with a slide-down, then apply the state
 * change and re-render. Used by the explicit close actions (backdrop tap,
 * ✕ buttons); data-saving actions close instantly.
 */
export function closeWithAnim(mutate: () => void): void {
  const el = app.querySelector<HTMLElement>('.bd');
  if (!el) { mutate(); render(); return; }
  el.classList.add('out');
  setTimeout(() => { mutate(); render(); }, 190);
}

/** "New version available" banner for the service worker update. */
export function showUpdateBanner(): void {
  if (document.getElementById('upd')) return;
  const b = document.createElement('div');
  b.id = 'upd';
  b.setAttribute('role', 'status');
  b.innerHTML = `New version available <button type="button">Reload</button>`;
  b.querySelector('button')?.addEventListener('click', () => location.reload());
  document.body.appendChild(b);
}
