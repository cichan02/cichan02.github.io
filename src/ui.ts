import { D0, PX, UNCAT } from './constants';
import { nowMin, TODAY } from './dates';
import { tabIcon } from './icons';
import { collect, scheduleSave } from './storage';
import { state } from './state';
import { esc } from './util';
import type { SheetEntry, Tab } from './types';
import { todayView } from './views/today';
import { calendarView } from './views/calendar';
import { reviewView } from './views/report';
import { settingsView } from './views/settings';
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

export function render(): void {
  const tl0 = document.getElementById('tl');
  if (tl0) state.scroll = tl0.scrollTop;
  const av = state.animView, as = state.animSheet;
  state.animView = false;
  state.animSheet = false;

  const body = state.corrupted
    ? corruptedView()
    : state.tab === 'today' ? todayView()
    : state.tab === 'calendar' ? calendarView()
    : state.tab === 'report' ? reviewView()
    : settingsView();

  app.className = av ? 'anim' : '';
  app.innerHTML = `<div class="view${av ? ' enter' : ''}">${body}</div>` +
    `<nav class="tabs"><div>${TABS.map(([k, t]) => `<button class="${state.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${tabIcon(k)}${t}</button>`).join('')}</div></nav>` +
    (state.sheet ? sheetView(as) : '') +
    (state.closing ? closeView(as) : '') +
    (state.psheet ? periodSheet() : '') +
    (state.cs ? catEditSheet(as) : '') +
    (state.gs ? goalSheet(as) : '');

  scheduleSave(collect(state));
  state.pop = null;

  // Keep every selected chip centered in its horizontal scroll row
  // (Report quick periods, goals period chips).
  document.querySelectorAll('.qrow .qp.on').forEach(el => centerChip(el));
  const t = document.getElementById('tl');
  if (t) {
    if (state.scroll == null) {
      state.scroll = state.day === TODAY()
        ? Math.max(0, ((nowMin() - D0) / 10) * PX - 200)
        : (((420 - D0) / 10) * PX - 20);
    }
    t.scrollTop = state.scroll;
  }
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

/** Switch view with the enter animation. */
export function switchView(): void {
  state.animView = true;
  state.scroll = null;
  window.scrollTo(0, 0);
  // Split the scroll reset and the DOM swap across compositor commits.
  // Doing both in one task makes iOS paint the fixed tab bar against the
  // stale scroll offset for a few frames (the visible "layout jump" on
  // every tab switch). The double rAF waits until the scroll has actually
  // been painted, then swaps the view.
  requestAnimationFrame(() => requestAnimationFrame(render));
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
