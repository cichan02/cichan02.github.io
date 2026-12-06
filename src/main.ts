import { registerSW } from 'virtual:pwa-register';
import { initActions } from './actions';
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
  // Recordings have no UI right now (the pomodoro timer is removed); a
  // resumed recording could never be stopped, so it is dropped. A stored
  // pomodoro payload is ignored the same way.
  state.timers = {};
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

initActions(document.getElementById('app') ?? document.body);
render();

/* PWA: offline cache + "new version available" banner. */
registerSW({
  immediate: true,
  onNeedRefresh() { showUpdateBanner(); }
});
