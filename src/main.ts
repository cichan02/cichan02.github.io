import { registerSW } from 'virtual:pwa-register';
import { initActions } from './actions';
import { TODAY } from './dates';
import { state } from './state';
import { collect, flushSave, loadData } from './storage';
import { render, showUpdateBanner } from './ui';
import { clockText } from './views/today';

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
  // A timer from another day is stale; drop it instead of resuming.
  state.timer = d.timer && d.timer.day === TODAY() ? d.timer : null;
  if (d.timerAct && d.acts.some(a => a.id === d.timerAct)) state.timerAct = d.timerAct;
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

/* Live timer clock (no full re-render) and periodic timeline refresh. */
setInterval(() => {
  if (!state.timer) return;
  const c = document.getElementById('clock');
  if (c) c.textContent = clockText();
}, 1000);
setInterval(() => {
  if (state.timer && !state.sheet && !state.closing) render();
}, 30000);

initActions(document.getElementById('app') ?? document.body);
render();

/* PWA: offline cache + "new version available" banner. */
registerSW({
  immediate: true,
  onNeedRefresh() { showUpdateBanner(); }
});
