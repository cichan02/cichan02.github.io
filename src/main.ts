import { registerSW } from 'virtual:pwa-register';
import { initActions, finalizePomodoro } from './actions';
import { TODAY } from './dates';
import type { Timer } from './types';
import { state } from './state';
import { collect, flushSave, loadData } from './storage';
import { render, showUpdateBanner } from './ui';

/* Load once, after everything is declared — the original bug's root cause
   (load() called before SKEY was initialized) cannot happen in modules. */
const res = loadData();
if (res.error) {
  state.corrupted = res.error;
} else if (res.data) {
  const d = res.data;
  state.acts = d.acts;
  state.blocks = d.blocks;
  state.notes = d.notes;
  state.closed = d.closed;
  state.goals = d.goals;
  // A recording from another day is stale; drop it instead of resuming.
  const timers: Record<string, Timer> = {};
  for (const k in d.timers) {
    const t = d.timers[k];
    if (t && t.day === TODAY()) timers[t.act] = t;
  }
  state.timers = timers;
  // An expired or stale pomodoro is dropped; its recording keeps running.
  state.pomodoro = d.pomodoro && d.pomodoro.day === TODAY() && d.pomodoro.endTs > Date.now() ? d.pomodoro : null;
  // Memorized Report tab selection.
  state.period = d.period;
  state.rmode = d.rmode;
}

/* Best-effort persistence: ask the browser to keep our storage. */
if ('storage' in navigator && typeof navigator.storage?.persist === 'function') {
  void navigator.storage.persist();
}

const persist = (): void => { if (!state.corrupted) flushSave(collect(state)); };
addEventListener('pagehide', persist);
addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') persist(); });

/* Pomodoro countdown (text-only tick) and completion check. */
setInterval(() => {
  const p = state.pomodoro;
  if (!p) return;
  if (Date.now() >= p.endTs) { finalizePomodoro(); return; }
  const c = document.getElementById('pomclock');
  if (c) {
    const s = Math.ceil((p.endTs - Date.now()) / 1000);
    c.textContent = `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
}, 1000);
setInterval(() => {
  if ((Object.keys(state.timers).length > 0 || state.pomodoro) && !state.sheet && !state.closing) render();
}, 30000);

initActions(document.getElementById('app') ?? document.body);
render();

/* PWA: offline cache + "new version available" banner. */
registerSW({
  immediate: true,
  onNeedRefresh() { showUpdateBanner(); }
});
