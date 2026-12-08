import { describe, expect, it, beforeEach } from 'vitest';
import { settingsView } from '../src/views/settings';
import { sheetView } from '../src/views/entry-sheet';
import { periodSheet } from '../src/views/period-sheet';
import { catEditSheet, goalSheet } from '../src/views/editors';
import { reviewView } from '../src/views/report';
import { todayView } from '../src/views/today';
import { calendarView } from '../src/views/calendar';
import { goalsSection } from '../src/views/goals';
import { toast } from '../src/ui';
import { TODAY, weekStartOf, shift, parseKey, pad, dkey } from '../src/dates';
import { goalStyle, goalTitle, state } from '../src/state';
import { SW } from '../src/constants';
import type { Goal, GoalSel, GoalSheet } from '../src/types';

describe('settings main screen', () => {
  it('shows the categories drill-down and backup rows', () => {
    state.cats = false;
    const html = settingsView();
    expect(html).toContain('data-a="cats"');
    expect(html).toContain('Export backup');
    expect(html).toContain('Import backup');
    expect(html).toContain('id="impfile"');
    expect(html).toContain('Reset all data');
  });

  it('renders the categories drill-down with parents, expand, add and drag handle', () => {
    state.cats = true;
    state.catOpen = null;
    const html = settingsView();
    expect(html).toContain('data-a="catsback"');
    expect(html).toContain('data-a="cnew"');
    expect(html).toContain('data-a="cedit"');
    expect(html).toContain('data-a="catx"');
    expect(html).toContain('data-a="snew"');
    expect(html).toContain('class="dnd"');
  });

  it('strikes through archived parents and shows subs of the expanded one', () => {
    state.cats = true;
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: true, subs: [] },
      { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [{ id: 's1', n: 'Snacks', i: 'cart', arch: true }] }
    ];
    state.catOpen = 'food';
    const html = settingsView();
    expect(html).toMatch(/<span class="nm arch">Work<\/span>/);
    expect(html).toContain('data-act="food"');
    expect(html).toMatch(/<span class="nm arch">Snacks<\/span>/);
  });

  beforeEach(() => {
    state.cats = false;
    state.catOpen = null;
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
      { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [] }
    ];
    state.blocks = [];
  });
});

describe('category editor sheet', () => {
  beforeEach(() => {
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
      { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [] }
    ];
    state.blocks = [{ id: 'b1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' }];
    state.cs = null;
  });

  it('parent editor: has title, icon, colour, archive and usage counter', () => {
    state.cs = { kind: 'parent', id: 'work', parent: null, title: 'Work', icon: 'work', color: '#3B7BF6', arch: false, iconOpen: false, colorOpen: false };
    const html = catEditSheet(false);
    expect(html).toContain('id="cs-title"');
    expect(html).toContain('data-a="csicopen"');
    expect(html).toContain('data-a="cscopen"');
    expect(html).toContain('data-a="csarch"');
    expect(html).toContain('data-a="csdel"');
    expect(html).toContain('Entries: 1');
    expect(html).not.toContain('id="cs-goal"');
  });

  it('sub editor: parent selector, icon, no colour row, inherits parent colour', () => {
    state.acts[0]?.subs.push({ id: 's1', n: 'Snacks', i: 'cart', arch: false });
    state.cs = { kind: 'sub', id: 's1', parent: 'food', title: 'Snacks', icon: 'cart', color: '', arch: false, iconOpen: false, colorOpen: false };
    const html = catEditSheet(false);
    expect(html).toContain('data-a="csmove"');
    expect(html).toContain('id="cs-title"');
    expect(html).not.toContain('data-a="cscopen"');
    // sub inherits parent colour (--c:#E26FA6)
    expect(html).toMatch(/--c:#E26FA6/);
  });

  it('save button is disabled while the title is empty', () => {
    state.cs = { kind: 'parent', id: null, parent: null, title: '', icon: 'star', color: SW[0] ?? '#3B7BF6', arch: false, iconOpen: false, colorOpen: false };
    expect(catEditSheet(false)).toMatch(/class="ib csv off"/);
    if (state.cs) state.cs.title = 'X';
    expect(catEditSheet(false)).toMatch(/class="ib csv"/);
    expect(catEditSheet(false)).not.toMatch(/class="ib csv off"/);
  });

  it('icon picker offers filled glyphs without any pack toggle', () => {
    state.cs = { kind: 'parent', id: null, parent: null, title: 'X', icon: 'heart', color: SW[0] ?? '#3B7BF6', arch: false, iconOpen: true, colorOpen: false };
    const html = catEditSheet(false);
    expect(html).not.toContain('data-a="cspack"');
    expect(html).toMatch(/class="on" data-a="csicon" data-v="heart"/);
    expect(html).toContain('fill="currentColor"');
  });
});

describe('entry sheet pickers', () => {
  beforeEach(() => {
    state.sheet = null;
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
      { id: 'old', n: 'Old', c: '#8E96A3', i: 'star', arch: true, subs: [] }
    ];
    state.blocks = [];
  });

  it('offers Uncategorised and hides archived activities, unless selected', () => {
    state.sheet = { id: null, track: 'plan', day: TODAY(), start: 540, end: 570, name: '', act: 'work', sub: null, planId: null };
    const html = sheetView(false);
    expect(html).toContain('data-id="uncat"');
    expect(html).toContain('Uncategorised');
    expect(html).not.toContain('data-id="old"');
  });

  it('keeps a selected archived activity visible in the chips', () => {
    state.sheet = { id: null, track: 'plan', day: TODAY(), start: 540, end: 570, name: '', act: 'old', sub: null, planId: null };
    const html = sheetView(false);
    expect(html).toContain('data-id="old"');
  });
});

describe('closed day is read-only', () => {
  beforeEach(() => {
    state.tab = 'today';
    state.closed = {};
    state.timers = {};
  });

  it('entries stay visible and the button switches to the summary label', () => {
    state.day = TODAY();
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work', status: 'done' },
      { id: 'p2', track: 'plan', day: TODAY(), start: 600, end: 660, act: 'food' }
    ];
    const openHtml = todayView();
    expect(openHtml).toContain('data-a="close"');
    expect(openHtml).toContain('Close day');
    state.closed[TODAY()] = true;
    const closedHtml = todayView();
    expect(closedHtml).toContain('data-id="p1"');
    expect(closedHtml).toContain('Day closed · summary');
  });
});

describe('plan visual language', () => {
  beforeEach(() => {
    state.tab = 'today';
    state.day = TODAY();
    state.closed = {};
    state.timers = {};
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' },
      { id: 'p2', track: 'plan', day: TODAY(), start: 600, end: 660, act: 'work', status: 'done' },
      { id: 'p3', track: 'plan', day: TODAY(), start: 700, end: 760, act: 'work', status: 'skipped' },
      { id: 'a1', track: 'actual', day: TODAY(), start: 800, end: 860, act: 'work' }
    ];
  });

  it('marks: going dot, stick check, crossed cross — actual entries unmarked', () => {
    const html = todayView();
    // name span carries no mark; the mark follows it as bare text
    expect(html).toMatch(/<span>Work<\/span> •</);
    expect(html).toMatch(/<span>Work<\/span> ✓</);
    expect(html).toMatch(/<span>Work<\/span> ✕</);
    expect(html).toMatch(/<span>Work<\/span><\/div>/); // actual has no mark
  });

  it('no cross overlay; strikethrough hits the name span only', () => {
    const html = todayView();
    expect(html).not.toContain('class="xout"');
    // the ✕ mark sits outside the name span so CSS can strike the span only
    expect(html).toMatch(/class="blk p sk" data-a="edit" data-id="p3"[\s\S]*?<span>Work<\/span> ✕<\/div>/);
  });
});

describe('plan review actions inside the entry sheet', () => {
  beforeEach(() => {
    state.sheet = null;
    state.closed = {};
    state.blocks = [];
    state.timers = {};
  });

  it('editing a plan entry offers Save, a two-column action grid and a style control', () => {
    state.sheet = { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    const html = sheetView(false);
    // save spans the full width, delete sits in the grid below
    expect(html).toMatch(/width:100%[^>]*data-a="shsave"|data-a="shsave"[^>]*>/);
    expect(html).toContain('data-a="shdel"');
    expect(html).toMatch(/class="gacts"/);
    expect(html).toContain('data-a="shdone"');
    expect(html).toContain('✓ As planned');
    expect(html).toContain('data-a="shadj"');
    expect(html).toContain('✎ Adjust');
    expect(html).toContain('data-a="shskip"');
    expect(html).toContain('✕ Skip');
    // planned style: crossed → still going → stick, in that order
    expect(html).toContain('data-a="shstyle"');
    const iCross = html.indexOf('✕ Crossed');
    const iGoing = html.indexOf('Still going');
    const iStick = html.indexOf('✓ Stick');
    expect(iCross).toBeGreaterThanOrEqual(0);
    expect(iGoing).toBeGreaterThan(iCross);
    expect(iStick).toBeGreaterThan(iGoing);
  });

  it('the style control highlights the plan status (none = still going)', () => {
    state.blocks = [{ id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' }];
    state.sheet = { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    expect(sheetView(false)).toMatch(/class="on" data-a="shstyle" data-v="none"/);
    const b0 = state.blocks[0];
    if (b0) b0.status = 'done';
    expect(sheetView(false)).toMatch(/class="on" data-a="shstyle" data-v="done"/);
    if (b0) b0.status = 'skipped';
    expect(sheetView(false)).toMatch(/class="on" data-a="shstyle" data-v="skipped"/);
  });

  it('actual entries and new entries have no plan-review row', () => {
    state.sheet = { id: 'a1', track: 'actual', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    expect(sheetView(false)).not.toContain('data-a="shdone"');
    expect(sheetView(false)).not.toContain('data-a="shstyle"');
    state.sheet = { id: null, track: 'plan', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    expect(sheetView(false)).not.toContain('data-a="shdone"');
    expect(sheetView(false)).not.toContain('data-a="shstyle"');
  });

  it('stick = solid outline, crossed = no outline, still going = dashed', () => {
    state.day = TODAY();
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work', status: 'done' },
      { id: 'p2', track: 'plan', day: TODAY(), start: 600, end: 660, act: 'work', status: 'skipped' },
      { id: 'p3', track: 'plan', day: TODAY(), start: 700, end: 760, act: 'work' }
    ];
    const html = todayView();
    expect(html).toMatch(/class="blk p dn" data-a="edit" data-id="p1"/);
    expect(html).toMatch(/class="blk p sk" data-a="edit" data-id="p2"/);
    expect(html).toMatch(/class="blk p" data-a="edit" data-id="p3"/);
  });

  it('timeline blocks no longer carry inline action icons', () => {
    state.day = TODAY();
    state.blocks = [{ id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 600, act: 'work' }];
    const html = todayView();
    expect(html).not.toContain('class="qa"');
    expect(html).toMatch(/class="blk p" data-a="edit" data-id="p1"/);
  });
});

describe('review breakdown segments', () => {
  beforeEach(() => {
    state.tab = 'report';
    state.rmode = 'breakdown';
    state.rcat = null;
    state.period = { t: 'day', day: TODAY() };
    state.blocks = [
      { id: 'b1', track: 'plan', day: TODAY(), start: 480, end: 600, act: 'work' },
      { id: 'b2', track: 'actual', day: TODAY(), start: 480, end: 540, act: 'work' },
      { id: 'b3', track: 'actual', day: TODAY(), start: 600, end: 660, act: 'food' }
    ];
  });

  it('renders tappable segments carrying the category id', () => {
    const html = reviewView();
    expect(html).toContain('data-a="rcat"');
    expect(html).toContain('data-v="work"');
    expect(html).toContain('data-v="food"');
    expect(html).toContain('All Logged');
    // percent labels tap exactly like their segments
    expect(html).toMatch(/class="dl" data-a="rcat" data-v="work"/);
  });

  it('tapping a segment focuses the category: caption and rows follow', () => {
    state.rcat = 'work';
    const html = reviewView();
    expect(html).not.toContain('All Logged');
    expect(html).toContain('Work');
    // other segment stays visible but dimmed
    expect(html).toMatch(/bseg dim" data-a="rcat" data-v="food"/);
    expect(html).toMatch(/class="bseg" data-a="rcat" data-v="work"/);
    // no reset link — tapping the focused segment again resets
    expect(html).not.toContain('all categories');
  });
});

describe('review compare donut wrapper', () => {
  it('sizes the compare donut inside a .pie wrapper (no overlap with legend)', () => {
    state.tab = 'report';
    state.period = { t: 'day', day: TODAY() };
    state.rmode = 'compare';
    state.blocks = [{ id: 'b1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' }];
    const html = reviewView();
    expect(html).toContain('class="pie"');
    expect(html).toMatch(/<div class="pie"><svg/);
    // mode pill icons are real SVG markup, not escaped path soup
    expect(html).not.toContain('&lt;path');
  });
});

describe('toast (persistent node)', () => {
  it('shows a message without touching the app tree', () => {
    const appBefore = document.getElementById('app')?.innerHTML;
    toast('Backup exported');
    expect(document.getElementById('toast')?.textContent).toBe('Backup exported');
    expect(document.getElementById('toast')?.className).toContain('show');
    expect(document.getElementById('app')?.innerHTML).toBe(appBefore);
  });
});

describe('report quick chips (seven-strip model)', () => {
  const y = new Date().getFullYear(), m = new Date().getMonth();
  const lastMonth = new Date(y, m - 1, 1);

  beforeEach(() => {
    state.tab = 'report';
    state.rmode = 'breakdown';
    state.rcat = null;
    state.period = { t: 'day', day: TODAY() };
    state.chipBase = { t: 'day', day: TODAY() };
    state.chipRel = true;
    state.blocks = [];
  });

  it('relative picks show the relative strip with the tail', () => {
    const html = reviewView();
    for (const label of ['Yesterday', 'Today', 'Tomorrow', 'Last Week', 'This Week', 'Next Week', 'Last Month', 'This Month', 'Next Month', 'Complete History', 'Custom']) {
      expect(html).toContain(label);
    }
    // past → future, left to right
    const iY = html.indexOf('Yesterday');
    const iT = html.indexOf('Today');
    const iTo = html.indexOf('Tomorrow');
    expect(iY).toBeLessThan(iT);
    expect(iT).toBeLessThan(iTo);
    // relative chips carry prel so picking them keeps this strip
    expect(html).toMatch(new RegExp(`class="qp on" data-a="prel" data-v="d:${TODAY()}"`));
    // the two dot separators between group and tail, and inside the tail
    expect(html.match(/class="qdot"/g)).toHaveLength(2);
  });

  it('future relative chips are dimmed, present ones are not', () => {
    const html = reviewView();
    expect(html).toMatch(/class="qp dim" data-a="prel" data-v="d:/); // Tomorrow
    expect(html).toMatch(/class="qp dim" data-a="prel" data-v="w:/); // Next Week
    expect(html).not.toMatch(new RegExp(`class="qp dim" data-a="prel" data-v="d:${TODAY()}"`));
    expect(html).not.toMatch(new RegExp(`class="qp dim" data-a="prel" data-v="d:${shift(TODAY(), -1)}"`));
  });

  it('last-N picks show the Last strip with the tail', () => {
    state.period = { t: 'range', n: 30 };
    state.chipBase = { t: 'range', n: 30 };
    state.chipRel = false;
    const html = reviewView();
    expect(html).toContain('Last 7 days');
    expect(html).toContain('Last 365 days');
    expect(html).not.toContain('Yesterday');
    expect(html).toMatch(/class="qp on" data-a="pper" data-v="r30"/);
    expect(html).toContain('Complete History');
  });

  it('absolute day shows every day of its month, ascending', () => {
    const day = `${lastMonth.getFullYear()}-${pad(lastMonth.getMonth() + 1)}-15`;
    state.period = { t: 'day', day };
    state.chipBase = { t: 'day', day };
    state.chipRel = false;
    const html = reviewView();
    const fy = lastMonth.getFullYear(), fm = lastMonth.getMonth();
    const dim = new Date(fy, fm + 1, 0).getDate();
    expect(html).toContain(`data-v="d:${fy}-${pad(fm + 1)}-01"`);
    expect(html).toContain(`data-v="d:${fy}-${pad(fm + 1)}-${pad(dim)}"`);
    // no relative chips in an absolute strip
    expect(html).not.toContain('Yesterday');
    expect(html).not.toContain('Tomorrow');
    // ascending past → future
    const first = html.indexOf(`d:${fy}-${pad(fm + 1)}-01"`);
    const last = html.indexOf(`d:${fy}-${pad(fm + 1)}-${pad(dim)}"`);
    const sel = html.indexOf(`d:${day}"`);
    expect(first).toBeLessThan(sel);
    expect(sel).toBeLessThan(last);
    expect(html).toMatch(new RegExp(`class="qp on" data-a="pper" data-v="d:${day}"`));
  });

  it('picking today as an absolute day keeps the month strip (bug regression)', () => {
    // 6 Dec 2026 picked from the December drill-down IS today, but the
    // origin is the sheet — the strip must be the month's days.
    state.period = { t: 'day', day: TODAY() };
    state.chipBase = { t: 'day', day: TODAY() };
    state.chipRel = false;
    const html = reviewView();
    expect(html).not.toContain('Yesterday');
    expect(html).not.toContain('Tomorrow');
    const dim = new Date(y, m + 1, 0).getDate();
    expect(html).toContain(`data-v="d:${y}-${pad(m + 1)}-01"`);
    expect(html).toContain(`data-v="d:${y}-${pad(m + 1)}-${pad(dim)}"`);
    expect(html).toMatch(new RegExp(`class="qp on" data-a="pper" data-v="d:${TODAY()}"`));
  });

  it('absolute week shows the weeks overlapping its month, ascending', () => {
    const wkBase = weekStartOf(shift(TODAY(), -14)); // two weeks back, absolute
    state.period = { t: 'week', day: wkBase };
    state.chipBase = { t: 'week', day: wkBase };
    state.chipRel = false;
    const d = parseKey(wkBase), wy = d.getFullYear(), wm = d.getMonth();
    const wFirst = weekStartOf(`${wy}-${pad(wm + 1)}-01`);
    const wLast = weekStartOf(dkey(new Date(wy, wm + 1, 0)));
    let count = 0;
    for (let w = wFirst; w <= wLast; w = shift(w, 7)) count++;
    const html = reviewView();
    expect(html).toContain(`data-v="w:${wFirst}"`);
    expect(html).toContain(`data-v="w:${wLast}"`);
    expect(html.match(new RegExp('data-a="pper" data-v="w:', 'g'))).toHaveLength(count);
    expect(html.indexOf(`w:${wFirst}"`)).toBeLessThan(html.indexOf(`w:${wLast}"`));
    expect(html).toMatch(new RegExp(`class="qp on" data-a="pper" data-v="w:${wkBase}"`));
  });

  it('absolute month shows the twelve months of its year, ascending', () => {
    // five months back — never one of the relative Last/This/Next months
    const am = new Date(y, m - 5, 1);
    const my = am.getFullYear(), mm = am.getMonth();
    state.period = { t: 'month', y: my, m: mm };
    state.chipBase = { t: 'month', y: my, m: mm };
    state.chipRel = false;
    const html = reviewView();
    expect(html).toContain(`data-v="m:${my}-01"`);
    expect(html).toContain(`data-v="m:${my}-12"`);
    expect(html.indexOf(`m:${my}-01"`)).toBeLessThan(html.indexOf(`m:${my}-12"`));
    // a fully past year has nothing dimmed
    if (my < y) expect(html).not.toMatch(/class="qp dim" data-a="pper" data-v="m:/);
    expect(html).toMatch(new RegExp(`class="qp on" data-a="pper" data-v="m:${my}-${pad(mm + 1)}"`));
  });

  it('year shows the years from the first record to the current year, ascending', () => {
    state.blocks = [
      { id: 'b1', track: 'plan', day: `${y - 2}-06-01`, start: 480, end: 540, act: 'work' },
      { id: 'b2', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' }
    ];
    state.period = { t: 'year', y };
    state.chipBase = { t: 'year', y };
    state.chipRel = false;
    const html = reviewView();
    expect(html).toContain(`data-v="y:${y - 2}"`);
    expect(html).toContain(`data-v="y:${y - 1}"`);
    expect(html.indexOf(`y:${y - 2}"`)).toBeLessThan(html.indexOf(`y:${y - 1}"`));
    expect(html.indexOf(`y:${y - 1}"`)).toBeLessThan(html.indexOf(`y:${y}"`));
    // current year is the last chip — no future years
    expect(html).not.toContain(`y:${y + 1}`);
    expect(html).toMatch(new RegExp(`class="qp on" data-a="pper" data-v="y:${y}"`));
  });

  it('complete history keeps the previous strip and marks its tail chip', () => {
    state.chipBase = { t: 'range', n: 90 };
    state.chipRel = false;
    state.period = { t: 'all' };
    const html = reviewView();
    expect(html).toContain('Last 7 days');
    expect(html).not.toContain('Yesterday');
    expect(html).toMatch(/class="qp on" data-a="pper" data-v="all"/);
  });

  it('complete history defaults to the relative strip at first open', () => {
    state.period = { t: 'all' };
    const html = reviewView();
    expect(html).toContain('Tomorrow');
    expect(html).toMatch(/class="qp on" data-a="pper" data-v="all"/);
  });

  it('custom selection underlines the custom chip', () => {
    state.period = { t: 'custom', start: '2026-01-01', end: '2026-01-31' };
    const html = reviewView();
    expect(html).toMatch(/class="qp on" data-a="pcustom"/);
  });

  it('the sheet Current Periods rows carry prel, drill-down rows carry pper', () => {
    state.psec = 'cur';
    state.pyear = y;
    const html = periodSheet();
    expect(html).toMatch(/data-a="prel" data-v="d:/); // e.g. Today
    expect(html).toMatch(new RegExp(`data-a="prel" data-v="d:${TODAY()}"`));
    // the year drill-down months stay absolute
    expect(html).toMatch(new RegExp(`data-a="pper" data-v="m:${y}-`));
  });
});

describe('period sheet (mockup model)', () => {
  const y = new Date().getFullYear();

  beforeEach(() => {
    state.psec = null;
    state.pyear = null;
    state.pmonth = null;
    state.pweek = null;
    state.pmode = 'months';
    state.blocks = [];
  });

  it('Current Periods section lists the nine rows, future ones dimmed', () => {
    state.psec = 'cur';
    const html = periodSheet();
    expect(html).toContain('Current Periods');
    expect(html).toContain('Tomorrow');
    expect(html).toContain('This Week');
    expect(html).toContain('Last Month');
    // rows carry prel so picking one keeps the relative strip
    expect(html).toMatch(/class="psub dim" data-a="prel" data-v="d:/);
    expect(html).toMatch(new RegExp(`class="psub" data-a="prel" data-v="d:${TODAY()}"`));
  });

  it('shows next year dimmed above the current year, but no +2', () => {
    const html = periodSheet();
    expect(html).toContain(`data-v="y:${y + 1}"`);
    expect(html).toMatch(new RegExp(`class="pmain dim" data-a="pper" data-v="y:${y + 1}"`));
    // descending: next year comes first
    expect(html.indexOf(`y:${y + 1}`)).toBeLessThan(html.indexOf(`y:${y}`));
    expect(html).not.toContain(`y:${y + 2}`);
  });

  it('expanded year holds the Months/Weeks toggle in its pill', () => {
    state.pyear = y;
    const html = periodSheet();
    expect(html).toContain('class="yhead"');
    expect(html).toContain('data-a="pmode"');
    // months run newest first: December above January
    const dec = html.indexOf('>December<');
    const jan = html.indexOf('>January<');
    expect(dec).toBeGreaterThanOrEqual(0);
    expect(jan).toBeGreaterThan(dec);
  });

  it('weeks run newest first inside a year', () => {
    state.pyear = y;
    state.pmode = 'weeks';
    const a = weekStartOf(shift(TODAY(), -14)); // two weeks ago
    const b = weekStartOf(TODAY());
    state.blocks = [
      { id: 'b1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work' },
      { id: 'b2', track: 'plan', day: shift(TODAY(), -14), start: 480, end: 540, act: 'work' }
    ];
    const html = periodSheet();
    expect(html.indexOf(`w:${b}`)).toBeLessThan(html.indexOf(`w:${a}`));
  });

  it('days inside an expanded month run newest first', () => {
    const y2 = new Date().getFullYear(), m2 = new Date().getMonth();
    state.pyear = y2;
    state.pmonth = { y: y2, m: m2 };
    const d1 = shift(TODAY(), -1), d2 = shift(TODAY(), -5);
    state.blocks = [
      { id: 'b1', track: 'plan', day: d1, start: 480, end: 540, act: 'work' },
      { id: 'b2', track: 'plan', day: d2, start: 480, end: 540, act: 'work' }
    ];
    const html = periodSheet();
    expect(html.indexOf(`d:${d1}`)).toBeLessThan(html.indexOf(`d:${d2}`));
  });
});

describe('plan tab without year mode', () => {
  beforeEach(() => {
    state.calY = new Date().getFullYear();
    state.calM = new Date().getMonth();
    state.blocks = [];
    state.goals = [];
    state.gopen = true;
    state.timers = {};
  });

  it('renders the month grid and no year toggle', () => {
    const html = calendarView();
    expect(html).toContain('class="mcal"');
    expect(html).not.toContain('data-a="calmode"');
    expect(html).not.toContain('data-a="calprev" data-'); // nav buttons stay, mode pills gone
    expect(html).toContain('data-a="calprev"');
    expect(html).toContain('data-a="calnext"');
  });

  it('shows the goals header with toggle and add actions', () => {
    const html = calendarView();
    expect(html).toContain('data-a="gtoggle"');
    expect(html).toContain('data-a="gadd"');
  });
});

describe('goals section', () => {
  const goal = (over: Partial<Goal>): Goal =>
    ({ id: 'g1', n: 'Deep work', i: 'target', c: '#3B7BF6', act: 'work', period: 'week', limit: 4, ...over });
  const SEL: GoalSel = {
    day: TODAY(),
    week: weekStartOf(TODAY()),
    month: { y: new Date().getFullYear(), m: new Date().getMonth() },
    year: new Date().getFullYear()
  };

  beforeEach(() => {
    state.goals = [];
    state.gopen = true;
    state.gsel = SEL;
    state.blocks = [];
    state.timers = {};
  });

  it('empty state invites to add the first goal', () => {
    expect(goalsSection({})).toContain('No goals yet');
  });

  it('collapsed section hides every list', () => {
    state.gopen = false;
    state.goals = [goal({})];
    const html = goalsSection({});
    expect(html).not.toContain('data-a="gper"');
    expect(html).not.toContain('data-a="gsedit"');
  });

  it('stacks one chips row and one card per mode that has goals', () => {
    state.goals = [goal({ id: 'd1', period: 'day', n: 'Daily walk' }), goal({ id: 'w1', period: 'week', n: 'Deep work' })];
    const html = goalsSection({});
    expect(html.match(/class="gsec"/g)).toHaveLength(2);
    expect(html).toContain('data-a="gper"');
    expect(html).toContain('Daily walk');
    expect(html).toContain('Deep work');
    // each goal is editable from its row
    expect(html).toContain('data-a="gsedit" data-id="d1"');
    expect(html).toContain('data-a="gsedit" data-id="w1"');
  });

  it('a goal shows only in the list of its own period', () => {
    state.goals = [goal({ id: 'm1', period: 'month', n: 'Monthly reading' })];
    const html = goalsSection({});
    expect(html).toContain('Monthly reading');
    // only the month chips row exists
    expect(html).toMatch(/data-a="gper" data-v="m:/);
    expect(html).not.toMatch(/data-a="gper" data-v="d:/);
  });

  it('rows show logged vs limit hours and mark over-limit in red', () => {
    state.goals = [goal({ id: 'd1', period: 'day', limit: 1 })];
    state.blocks = [{ id: 'a1', track: 'actual', day: TODAY(), start: 480, end: 600, act: 'work' }]; // 2 h
    const html = goalsSection({});
    expect(html).toContain('2 h');
    expect(html).toContain('/ 1 h');
    expect(html).toMatch(/class="gv over"/);
    expect(html).toMatch(/bar" style="--c:var\(--bad\)"/);
    // the bar carries no now-tick anymore — at most the planned mark
    expect(html).not.toMatch(/<b style="left:calc\(/);
  });

  it('a goal bar carries a black mark at the planned-hours position', () => {
    state.goals = [goal({ id: 'd1', period: 'day', limit: 4 })];
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 720, act: 'work' },  // 4 h planned
      { id: 'a1', track: 'actual', day: TODAY(), start: 480, end: 540, act: 'work' } // 1 h logged
    ];
    const html = goalsSection({});
    // mark = planned/limit of the bar, capped at 99% — here exactly the limit
    expect(html).toMatch(/<b class="pm" style="left:calc\(99\.0% - 1px\)"><\/b>/);

    state.blocks = [{ id: 'p2', track: 'plan', day: TODAY(), start: 480, end: 600, act: 'work' }]; // 2 h planned
    expect(goalsSection({})).toMatch(/<b class="pm" style="left:calc\(50\.0% - 1px\)"><\/b>/);

    // nothing planned — no mark
    state.blocks = [{ id: 'a2', track: 'actual', day: TODAY(), start: 480, end: 600, act: 'work' }];
    expect(goalsSection({})).not.toContain('class="pm"');
  });

  it('rows with nothing logged are greyed out', () => {
    state.goals = [goal({ id: 'w1' })];
    const html = goalsSection({});
    expect(html).toMatch(/class="gv zero"/);
    expect(html).toMatch(/<b>0<\/b> \/ 4 h/);
    // no red, no over
    expect(html).not.toMatch(/class="gv over"/);
  });
});

describe('goal editor sheet', () => {
  const gs = (over: Partial<GoalSheet> = {}): void => {
    state.gs = {
      id: null, title: '', titlePicked: false, icon: 'target', color: '#3B7BF6', act: null, sub: null,
      period: 'week', limit: '1', iconOpen: false, colorOpen: false, iconPicked: false, colorPicked: false, ...over
    };
  };

  beforeEach(() => {
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
      { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [{ id: 's1', n: 'Snacks', i: 'cart', arch: false }] }
    ];
    state.gs = null;
  });

  it('has title, icon, colour, category, period and limit controls', () => {
    gs({ title: 'Deep work' });
    const html = goalSheet(false);
    expect(html).toContain('id="gs-title"');
    expect(html).toContain('data-a="gsicopen"');
    expect(html).toContain('data-a="gscopen"');
    expect(html).toContain('data-a="gsperiod"');
    expect(html).toContain('id="gs-limit"');
    expect(html).toContain('All categories');
    expect(html).toContain('Work');
    expect(html).not.toContain('data-a="gsdel"'); // create mode has no delete
  });

  it('save stays disabled until the title is set', () => {
    gs({});
    expect(goalSheet(false)).toMatch(/class="ib csv off"/);
    gs({ title: 'X' });
    expect(goalSheet(false)).toMatch(/class="ib csv"/);
    expect(goalSheet(false)).not.toMatch(/class="ib csv off"/);
  });

  it('close sits top left, save top right', () => {
    gs({ title: 'X' });
    const html = goalSheet(false);
    const close = html.indexOf('data-a="gsclose"');
    const spacer = html.indexOf('class="sp"', close);
    const save = html.indexOf('data-a="gssave"', spacer);
    expect(close).toBeGreaterThanOrEqual(0);
    expect(spacer).toBeGreaterThan(close);
    expect(save).toBeGreaterThan(spacer);
  });

  it('a category with subs offers the whole-category chip and its subs', () => {
    gs({ act: 'food' });
    const html = goalSheet(false);
    expect(html).toContain('Whole category');
    expect(html).toContain('data-a="gssub" data-id="s1"');
    expect(html).toMatch(/class="chip on" style="--c:#E26FA6" data-a="gsact" data-id="food"/);
  });

  it('all-categories goal has no subcategory picker', () => {
    gs({ act: null });
    const html = goalSheet(false);
    expect(html).toMatch(/class="chip on" style="--c:#8E96A3" data-a="gsact"/);
    expect(html).not.toContain('Whole category');
    expect(html).not.toContain('data-a="gssub"');
  });

  it('edit mode shows the delete button and the tracked target', () => {
    gs({ id: 'g1', title: 'Deep work', act: 'food', sub: 's1' });
    const html = goalSheet(false);
    expect(html).toContain('data-a="gsdel"');
    expect(html).toContain('Tracks Snacks');
    gs({ id: 'g1', title: 'Everything', act: null });
    expect(goalSheet(false)).toContain('Tracks every category');
  });

  it('setup comes first: category, period, limit, then title, icon and colour', () => {
    gs({});
    const html = goalSheet(false);
    const cat = html.indexOf('>Category</label>');
    const period = html.indexOf('>Repeat period</label>');
    const limit = html.indexOf('>Limit, hours per period</label>');
    const title = html.indexOf('>Title</label>');
    const icoRow = html.indexOf('<span>Icon</span>');
    const colour = html.indexOf('<span>Colour</span>');
    expect(cat).toBeGreaterThanOrEqual(0);
    expect(period).toBeGreaterThan(cat);
    expect(limit).toBeGreaterThan(period);
    expect(title).toBeGreaterThan(limit);
    expect(icoRow).toBeGreaterThan(title);
    expect(colour).toBeGreaterThan(icoRow);
  });

  it('title defaults to the tracked subcategory or category', () => {
    expect(goalTitle('work', null)).toBe('Work');
    expect(goalTitle('food', 's1')).toBe('Snacks');
    expect(goalTitle(null, null)).toBe('');
  });

  it('icon and colour inherit the selected category via goalStyle', () => {
    expect(goalStyle('work')).toEqual({ i: 'work', c: '#3B7BF6' });
    expect(goalStyle(null)).toEqual({ i: 'crown', c: '#8E96A3' });
    // unknown ids fall back to Uncategorised like everywhere else
    expect(goalStyle('gone')).toEqual({ i: 'uncat', c: '#8E96A3' });
  });
});
