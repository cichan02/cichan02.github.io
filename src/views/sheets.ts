import { pie, toItems } from '../charts';
import { daysBetween, fmt, hm, dayTitle, dayDate, parseKey, pad, shift, TODAY, weekStartOf } from '../dates';
import { icon, iconKeys, ico, X, CH, SVG } from '../icons';
import { adherence, calInfo, periodIsFuture, stats } from '../logic';
import { actOf, subOf, state } from '../state';
import { SW, UNCAT } from '../constants';
import { esc } from '../util';
import { enc, periodIs } from './report';
import { sheetColor, sheetEntries } from './settings';
import type { GoalPeriod, GoalSheet, Period } from '../types';

const PERIOD_LABEL: Record<GoalPeriod, string> = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' };

const TRASH = '<path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M6 7v13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7M10 11v6M14 11v6"/>';

/** Legend rows used in the day summary. */
export function legendRows(st: ReturnType<typeof stats>): string {
  const ids = [...new Set([...Object.keys(st.P), ...Object.keys(st.A)])]
    .sort((a, b) => ((st.A[b] ?? 0) + (st.P[b] ?? 0)) - ((st.A[a] ?? 0) + (st.P[a] ?? 0)));
  if (!ids.length) return '';
  return `<div class="legend"><div class="lg lgh"><span></span><span></span><span class="t">plan</span><span class="t">actual</span></div>${ids.map(id => `<div class="lg">${ico(actOf(id))}<span>${esc(actOf(id).n)}</span><span class="t">${st.P[id] ? esc(hm(st.P[id])) : '—'}</span><span class="t"><b>${st.A[id] ? esc(hm(st.A[id])) : '—'}</b></span></div>`).join('')}</div>`;
}

/** New / edit entry sheet. */
export function sheetView(anim: boolean): string {
  const s = state.sheet;
  if (!s) return '';
  const edit = !!s.id;
  const isPlan = edit && s.track === 'plan';
  // Current status of the edited plan, for the planned-style control.
  const pstat = isPlan ? state.blocks.find(b => b.id === s.id)?.status ?? 'none' : 'none';
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Entry"><div class="grab"></div>
    <div class="row"><h2 style="font-size:20px">${edit ? 'Edit entry' : 'New entry'}</h2><span class="sp"></span><button class="ib" style="background:var(--soft)" data-a="shclose" aria-label="Close">${X}</button></div>
    <div class="seg" style="margin-top:12px"><button class="${s.track === 'plan' ? 'on' : ''}" data-a="shtrack" data-v="plan">Plan</button><button class="${s.track === 'actual' ? 'on' : ''}" data-a="shtrack" data-v="actual">Actual</button></div>
    <label class="f" for="sh-name">Name</label>
    <input type="text" id="sh-name" value="${esc(s.name)}" placeholder="${esc((subOf(s.act, s.sub) ?? actOf(s.act)).n)}" maxlength="40">
    <label class="f">Activity</label>
    <div class="chips wrap">${[...state.acts.filter(a => !a.arch || a.id === s.act), actOf(UNCAT)].map(a => `<button class="chip${s.act === a.id ? ' on' : ''}" style="--c:${a.c}" data-a="shact" data-id="${a.id}">${ico(a)}${esc(a.n)}</button>`).join('')}</div>
    ${(actOf(s.act).subs ?? []).some(x => !x.arch || x.id === s.sub) ? `<label class="f">Subcategory</label>
    <div class="chips wrap"><button class="chip${!s.sub ? ' on' : ''}" style="--c:${actOf(s.act).c}" data-a="shsub">${ico({ c: actOf(s.act).c, i: actOf(s.act).i })}None</button>${(actOf(s.act).subs ?? []).filter(x => !x.arch || x.id === s.sub).map(x => `<button class="chip${s.sub === x.id ? ' on' : ''}" style="--c:${actOf(s.act).c}" data-a="shsub" data-id="${x.id}"><span class="ico" style="--c:${actOf(s.act).c}">${icon(x.i)}</span>${esc(x.n)}</button>`).join('')}</div>` : ''}
    <div class="two"><div><label class="f" for="sh-start">Start</label><input type="time" id="sh-start" step="600" value="${fmt(s.start)}"></div>
    <div><label class="f" for="sh-end">End</label><input type="time" id="sh-end" step="600" value="${s.end >= 1440 ? '00:00' : fmt(s.end)}"></div></div>
    <div class="row" style="margin-top:20px"><button class="btn pri" style="width:100%;padding:14px;border-radius:16px" data-a="shsave">Save</button></div>
    ${edit ? `<div class="gacts" style="margin-top:8px"><button class="btn dng gact" data-a="shdel" aria-label="Delete entry">${SVG(TRASH)}Delete</button>${isPlan ? `<button class="btn pri gact" data-a="shdone" aria-label="Mark done and record as planned">✓ As planned</button><button class="btn gact" data-a="shadj" aria-label="Log actual with adjustments">✎ Adjust</button><button class="btn gact" data-a="shskip" aria-label="Mark as skipped">✕ Skip</button>` : ''}</div>` : ''}
    ${isPlan ? `<div class="seg" style="margin-top:8px">${(['skipped', 'none', 'done'] as const).map(v => `<button class="${pstat === v ? 'on' : ''}" data-a="shstyle" data-v="${v}" aria-label="Planned style ${v}">${v === 'done' ? '✓ Stick' : v === 'skipped' ? '✕ Crossed' : 'Still going'}</button>`).join('')}</div>` : ''}</div></div>`;
}

/** Day summary ("Close day") sheet. */
export function closeView(anim: boolean): string {
  const d = state.day;
  const st = stats(state.blocks, state.timers, [d]);
  const pct = st.plan ? Math.round((st.match / st.plan) * 100) : 0;
  return `<div class="bd${anim ? ' enter' : ''}" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Day summary"><div class="grab"></div>
    <div class="row"><div><div class="small mute">${dayTitle(d)}, ${dayDate(d)}</div><h2 style="font-size:22px">Day summary</h2></div><span class="sp"></span><button class="ib" style="background:var(--soft)" data-a="clclose" aria-label="Close">${X}</button></div>
    <div class="pies three" style="margin-top:12px">
      ${pie(toItems(st.P), hm(st.plan), 'plan', 'plan')}
      ${pie(toItems(st.A), hm(st.act), 'actual', 'actual')}
      ${pie(adherence(st), pct + '%', 'on plan', 'matched')}
    </div>
    <div class="stat"><div><b>${esc(hm(st.match))}</b><span class="small mute">on plan</span></div><div><b>${esc(hm(Math.max(0, st.plan - st.match)))}</b><span class="small mute">missed</span></div><div><b>${esc(hm(Math.max(0, st.act - st.match)))}</b><span class="small mute">unplanned</span></div></div>
    ${legendRows(st)}
    <div style="margin-top:16px"><button class="btn pri" style="width:100%;padding:14px;border-radius:16px" data-a="clsave">Close day</button></div></div></div>`;
}

/** Report period picker sheet. */
export function periodSheet(): string {
  const info = calInfo(state.blocks), todayK = TODAY(), now = new Date();
  const dayLbl = (d: string): string =>
    new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short' }).format(parseKey(d));
  const wk = (d: string): string =>
    new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(parseKey(d));
  const CAL = '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3.5V7M16 3.5V7"/>';
  const chev = (open: boolean): string =>
    `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${open ? '<path d="M6 9l6 6 6-6"/>' : '<path d="M9 6l6 6-6 6"/>'}</svg>`;
  const secRow = (key: string, label: string, icoPath?: string): string => {
    const open = state.psec === key;
    return `<button class="pitem" data-a="psec" data-v="${key}">${icoPath ? `<svg class="cico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CAL}</svg>` : chev(open)}<span class="nm">${label}</span></button>`;
  };
  const sel = (label: string, v: string, on: boolean, dim = false): string =>
    `<button class="psub${dim ? ' dim' : ''}" data-a="pper" data-v="${v}"><span class="nm">${esc(label)}</span><span class="sp"></span>${on ? '<span class="ok">✓</span>' : ''}</button>`;

  let curBody = '';
  if (state.psec === 'cur') {
    const ws0 = weekStartOf(todayK);
    const nextM = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const rows: Array<[string, Period]> = [
      ['Tomorrow', { t: 'day', day: shift(todayK, 1) }],
      ['Today', { t: 'day', day: todayK }],
      ['Yesterday', { t: 'day', day: shift(todayK, -1) }],
      ['Next Week', { t: 'week', day: shift(ws0, 7) }],
      ['This Week', { t: 'week', day: ws0 }],
      ['Last Week', { t: 'week', day: shift(ws0, -7) }],
      ['Next Month', { t: 'month', y: nextM.getFullYear(), m: nextM.getMonth() }],
      ['This Month', { t: 'month', y: now.getFullYear(), m: now.getMonth() }],
      ['Last Month', { t: 'month', y: prevM.getFullYear(), m: prevM.getMonth() }]
    ];
    curBody = rows.map(([l, p]) => sel(l, enc(p), periodIs(p), periodIsFuture(p))).join('');
  }

  let body = '';
  if (state.psec === 'rec') {
    [7, 14, 30, 90, 365].forEach(n => { body += sel(`Last ${n} days`, 'r' + n, periodIs({ t: 'range', n })); });
  }
  if (state.psec === 'custom') {
    body += `<div class="two" style="margin:4px 0 0 27px"><div><label class="f" for="pc-start">From</label><input type="date" id="pc-start" value="${state.custom.start}"></div>
      <div><label class="f" for="pc-end">To</label><input type="date" id="pc-end" value="${state.custom.end}"></div></div>
      <div style="margin:12px 0 4px 27px"><button class="btn pri" style="width:100%;padding:12px;border-radius:14px" data-a="pcapply">Apply</button></div>`;
  }

  const firstDay = state.blocks.length ? state.blocks.reduce((m, b) => (b.day < m ? b.day : m), state.blocks[0]?.day ?? todayK) : todayK;
  let years = '';
  // Future years show up dimmed, like the mockup's 2027/2028.
  for (let y = now.getFullYear() + 2; y >= +firstDay.slice(0, 4); y--) {
    const has = Object.keys(info).some(d => d.startsWith(String(y)));
    const open = state.pyear === y;
    years += open
      ? `<div class="yhead"><button class="pmain" data-a="pper" data-v="y:${y}"><span class="nm">${y}</span><span class="sp"></span>${periodIs({ t: 'year', y }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pyear" data-v="${y}" aria-label="Close ${y}">${chev(true)}</button><div class="seg">${['months', 'weeks'].map(md => `<button class="${state.pmode === md ? 'on' : ''}" data-a="pmode" data-v="${md}">${md === 'months' ? 'Months' : 'Weeks'}</button>`).join('')}</div></div>`
      : `<div class="psplit top"><button class="pmain${has ? '' : ' dim'}" data-a="pper" data-v="y:${y}"><span class="nm">${y}</span><span class="sp"></span>${periodIs({ t: 'year', y }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pyear" data-v="${y}" aria-label="Open ${y}">${chev(false)}</button></div>`;
    if (!open) continue;
    if (state.pmonth && state.pmonth.y === y) {
      const { y: my, m: mm } = state.pmonth;
      const dm = Object.keys(info).filter(d => d.startsWith(`${my}-${pad(mm + 1)}`)).sort().reverse();
      years += `<button class="psub" data-a="pmonthback"><span class="nm">‹ Months</span></button>
        ${dm.length ? dm.map(dd => sel(dayLbl(dd), 'd:' + dd, periodIs({ t: 'day', day: dd }))).join('') : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this month.</div>'}`;
      continue;
    }
    if (state.pweek && state.pweek.startsWith(String(y))) {
      const ws = state.pweek;
      const dw = daysBetween(ws, shift(ws, 6)).filter(dd => info[dd]).reverse();
      years += `<button class="psub" data-a="pweekback"><span class="nm">‹ Weeks</span></button>
        ${dw.length ? dw.map(dd => sel(dayLbl(dd), 'd:' + dd, periodIs({ t: 'day', day: dd }))).join('') : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this week.</div>'}`;
      continue;
    }
    if (state.pmode === 'months') {
      for (let m = 11; m >= 0; m--) {
        const has = Object.keys(info).some(d => d.startsWith(`${y}-${pad(m + 1)}`));
        const mn = new Intl.DateTimeFormat('en', { month: 'long' }).format(new Date(y, m, 1));
        years += `<div class="psplit"><button class="pmain${has ? '' : ' dim'}" data-a="pper" data-v="m:${y}-${pad(m + 1)}"><span class="nm">${mn}</span><span class="sp"></span>${periodIs({ t: 'month', y, m }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pgomonth" data-v="${y}-${pad(m + 1)}" aria-label="Open ${mn}">${chev(false)}</button></div>`;
      }
    } else {
      const weeks = [...new Set(Object.keys(info).filter(d => d.startsWith(String(y))).map(weekStartOf))].sort().reverse();
      years += weeks.length
        ? weeks.map(ws => `<div class="psplit"><button class="pmain" data-a="pper" data-v="w:${ws}"><span class="nm">${esc(wk(ws))} – ${esc(wk(shift(ws, 6)))}</span><span class="sp"></span>${periodIs({ t: 'week', day: ws }) ? '<span class="ok">✓</span>' : ''}</button><button class="parrow" data-a="pgoweek" data-v="${ws}" aria-label="Open week">${chev(false)}</button></div>`).join('')
        : '<div class="small mute" style="padding:6px 0 6px 27px">No entries this year yet.</div>';
    }
  }

  return `<div class="bd enter" data-a="backdrop"><div class="sheet" role="dialog" aria-label="Period"><div class="grab"></div>
    <div class="psh-hdr"><button class="ib" style="background:var(--soft)" data-a="pclose" aria-label="Close">${X}</button><div class="psh-t">Period</div></div>
    ${secRow('cur', 'Current Periods')}
    ${state.psec === 'cur' ? curBody : ''}
    ${secRow('rec', 'Recent Days')}
    ${state.psec === 'rec' ? body : ''}
    ${secRow('custom', 'Custom', 'cal')}
    ${state.psec === 'custom' ? body : ''}
    <button class="pitem" data-a="pper" data-v="all"><svg class="cico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${CAL}</svg><span class="nm">Complete History<span class="sub">All entries from the very first day</span></span></button>
    ${years}
  </div></div>`;
}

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
