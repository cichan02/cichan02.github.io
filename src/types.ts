export type Track = 'plan' | 'actual';
export type BlockStatus = 'done' | 'skipped';
export type Tab = 'today' | 'calendar' | 'report' | 'settings';

export interface SubActivity {
  id: string;
  n: string;
  i: string;
  arch: boolean;
}

export interface Activity {
  id: string;
  n: string;
  c: string;
  i: string;
  /** Archived categories are hidden from pickers but keep their entry history. */
  arch: boolean;
  subs: SubActivity[];
}

export interface Block {
  id: string;
  track: Track;
  day: string;
  start: number;
  end: number;
  act: string;
  sub?: string;
  name?: string;
  status?: BlockStatus;
  /** Live timer block; never persisted. */
  live?: boolean;
}

export interface Timer {
  act: string;
  day: string;
  startMin: number;
  startTs: number;
}

/** Pomodoro countdown attached to one activity's recording. */
export interface Pomodoro {
  act: string;
  day: string;
  mode: 'focus' | 'break';
  durationMin: number;
  endTs: number;
}

export type RMode = 'breakdown' | 'compare';

export type Period =
  | { t: 'day'; day: string }
  | { t: 'week'; day: string }
  | { t: 'month'; y: number; m: number }
  | { t: 'year'; y: number }
  | { t: 'range'; n: number }
  | { t: 'custom'; start: string; end: string }
  | { t: 'all' };

export interface CustomRange {
  start: string;
  end: string;
}

export interface SheetEntry {
  id: string | null;
  track: Track;
  day: string;
  start: number;
  end: number;
  name: string;
  act: string;
  sub: string | null;
  planId: string | null;
}

export interface GoalMap {
  [actId: string]: number;
}

export interface NoteMap {
  [day: string]: string;
}

/** Backup file payload: nested, versioned. */
export interface BackupFile {
  app: 'double-day';
  exportedAt: string;
  data: AppData;
}

/** Schema of the persisted payload (doubleDay_v2) and of backups. */
export interface AppData {
  schemaVersion: number;
  acts: Activity[];
  blocks: Block[];
  notes: NoteMap;
  closed: Record<string, boolean>;
  goals: GoalMap;
  /** Per-activity stopwatch recordings, keyed by activity id. */
  timers: Record<string, Timer>;
  /** Running pomodoro countdown, if any. */
  pomodoro: Pomodoro | null;
  /** Last period chosen in the Report tab (memorized across reloads). */
  period: Period;
  /** Last Report tab mode: breakdown or compare. */
  rmode: RMode;
}

/** Mutable fields of the category editor sheet (create or edit). */
export interface CatSheet {
  kind: 'parent' | 'sub';
  /** Category id in edit mode; null in create mode. */
  id: string | null;
  /** Parent id: fixed for parents, selectable for subcategories. */
  parent: string | null;
  title: string;
  icon: string;
  /** Parent kind only; subcategories inherit the parent's color. */
  color: string;
  /** Weekly goal in hours, kept as the raw input string. */
  goal: string;
  arch: boolean;
  iconOpen: boolean;
  colorOpen: boolean;
}

/** Mutable application state: persisted data + UI-only fields. */
export interface State extends Omit<AppData, 'schemaVersion'> {
  tab: Tab;
  day: string;
  /** Pomodoro segment duration (minutes): 25 focus or 5 break. */
  pomDur: number;
  /** Activity selected for the pomodoro countdown target. */
  pomAct: string;
  sheet: SheetEntry | null;
  closing: boolean;
  period: Period;
  psheet: boolean;
  pyear: number | null;
  pmode: 'months' | 'weeks';
  pmonth: { y: number; m: number } | null;
  pweek: string | null;
  psec: string | null;
  rmode: 'breakdown' | 'compare';
  custom: CustomRange;
  /** Settings tab drill-down: the categories screen is open. */
  cats: boolean;
  /** Parent category expanded to show its subcategories. */
  catOpen: string | null;
  /** Category/subcategory editor sheet. */
  cs: CatSheet | null;
  /** Report tab: focused category from a tapped breakdown segment. */
  rcat: string | null;
  toast: string;
  scroll: number | null;
  animView: boolean;
  animSheet: boolean;
  pop: string | null;
  calMode: 'month' | 'year';
  calY: number;
  calM: number;
  /** Set when stored data failed validation and must not be overwritten. */
  corrupted: string | null;
}

export interface StatsResult {
  P: Record<string, number>;
  A: Record<string, number>;
  plan: number;
  act: number;
  match: number;
}

export interface DonutItem {
  l: string;
  v: number;
  c: string;
  /** Source activity id, set by toItems for tappable breakdown segments. */
  id?: string;
}
