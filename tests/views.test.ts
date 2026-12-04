import { describe, expect, it, beforeEach } from 'vitest';
import { settingsView } from '../src/views/settings';
import { sheetView, catEditSheet } from '../src/views/sheets';
import { reviewView } from '../src/views/report';
import { recordCard, todayView } from '../src/views/today';
import { TODAY } from '../src/dates';
import { state } from '../src/state';
import { SW } from '../src/constants';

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

describe('pomodoro category picker', () => {
  beforeEach(() => {
    state.pomodoro = null;
    state.pomAct = 'work';
    state.acts = [
      { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
      { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [] },
      { id: 'old', n: 'Old', c: '#8E96A3', i: 'star', arch: true, subs: [] }
    ];
  });

  it('chips pick the pomodoro target, not start/stop timers', () => {
    const html = recordCard();
    expect(html).toContain('Pomodoro');
    expect(html).not.toContain('data-a="toggletimer"');
    expect(html.match(/data-a="pomact"/g)).toHaveLength(2);
    expect(html).toMatch(/class="chip on" style="--c:#3B7BF6"/);
    expect(html).not.toContain('data-id="old"');
  });

  it('keeps a selected archived category visible and marks it', () => {
    state.pomAct = 'old';
    const html = recordCard();
    expect(html).toContain('data-id="old"');
    expect(html).toMatch(/class="chip on" style="--c:#8E96A3"/);
  });
});

describe('closed day is read-only', () => {
  beforeEach(() => {
    state.tab = 'today';
    state.closed = {};
    state.timers = {};
    state.pomodoro = null;
  });

  it('closed day shows no action buttons', () => {
    state.day = TODAY();
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, act: 'work', status: 'done' },
      { id: 'p2', track: 'plan', day: TODAY(), start: 600, end: 660, act: 'food' } // unconfirmed
    ];
    const openHtml = todayView();
    expect(openHtml).toMatch(/data-a="aspl" data-id="p2"/);
    state.closed[TODAY()] = true;
    const closedHtml = todayView();
    expect(closedHtml).not.toContain('data-a="aspl"');
  });
});

describe('how did the plan go card', () => {
  beforeEach(() => {
    state.tab = 'today';
    state.closed = {};
    state.timers = {};
    state.pomodoro = null;
    state.day = TODAY();
    state.blocks = [
      { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 600, act: 'work' },
      { id: 'p2', track: 'plan', day: TODAY(), start: 600, end: 660, act: 'food', status: 'done' },
      { id: 'p3', track: 'plan', day: TODAY(), start: 700, end: 760, act: 'rest', status: 'skipped' }
    ];
  });

  it('lists every plan entry of the day with its status', () => {
    const html = todayView();
    expect(html).toContain('How did the plan go?');
    expect(html).toContain('data-id="p1"');
    expect(html).toContain('data-id="p2"');
    expect(html).toContain('data-id="p3"');
    expect(html).toContain('✓ done');
    expect(html).toContain('✕ skipped');
  });

  it('unconfirmed entries get buttons on open days, none on closed days', () => {
    let html = todayView();
    expect(html).toMatch(/data-a="aspl" data-id="p1"/);
    expect(html).toMatch(/data-a="adj" data-id="p1"/);
    expect(html).toMatch(/data-a="skip" data-id="p1"/);
    // confirmed entries carry no buttons
    expect(html).not.toContain('data-a="aspl" data-id="p2"');
    state.closed[TODAY()] = true;
    html = todayView();
    expect(html).not.toContain('data-a="aspl"');
    // entries are still listed on a closed day
    expect(html).toContain('data-id="p1"');
  });
});

describe('plan review actions inside the entry sheet', () => {
  beforeEach(() => {
    state.sheet = null;
    state.closed = {};
    state.blocks = [];
    state.timers = {};
  });

  it('editing a plan entry offers As planned, Adjust and Skip', () => {
    state.sheet = { id: 'p1', track: 'plan', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    const html = sheetView(false);
    expect(html).toContain('data-a="shdone"');
    expect(html).toContain('✓ As planned');
    expect(html).toContain('data-a="shadj"');
    expect(html).toContain('✎ Adjust');
    expect(html).toContain('data-a="shskip"');
    expect(html).toContain('✕ Skip');
    expect(html).toContain('data-a="shsave"');
    expect(html).toContain('data-a="shdel"');
  });

  it('actual entries and new entries have no plan-review row', () => {
    state.sheet = { id: 'a1', track: 'actual', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    expect(sheetView(false)).not.toContain('data-a="shdone"');
    state.sheet = { id: null, track: 'plan', day: TODAY(), start: 480, end: 540, name: '', act: 'work', sub: null, planId: null };
    expect(sheetView(false)).not.toContain('data-a="shdone"');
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
