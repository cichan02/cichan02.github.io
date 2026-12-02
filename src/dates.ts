const pad = (n: number): string => String(n).padStart(2, '0');
export { pad };

/** Minutes (0..1439+) → "HH:MM". */
export const fmt = (m: number): string => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
/** Minutes; 1440 renders as "24:00". */
export const fmtE = (m: number): string => (m >= 1440 ? '24:00' : fmt(m));

/** "HH:MM" → minutes. */
export const toMin = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Date → "YYYY-MM-DD" (local). */
export const dkey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "YYYY-MM-DD" → Date (noon, safe across DST). */
export const parseKey = (k: string): Date => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12);
};

export const shift = (k: string, n: number): string => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dkey(d);
};

export const TODAY = (): string => dkey(new Date());

export const nowMin = (): number => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Minutes → "2 h 30 m" / "45 m". */
export const hm = (min: number): string => {
  min = Math.round(min);
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ` ${m} m` : ''}` : `${m} m`;
};

const DAY_FMT = new Intl.DateTimeFormat('en', { weekday: 'long' });
const DATE_FMT = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' });

export const dayTitle = (k: string): string => DAY_FMT.format(parseKey(k));
export const dayDate = (k: string): string => DATE_FMT.format(parseKey(k));

export const daysBetween = (s: string, e: string): string[] => {
  if (e < s) return [];
  const out: string[] = [];
  for (let d = s; ; d = shift(d, 1)) {
    out.push(d);
    if (d === e) break;
  }
  return out;
};

/** Monday of the week containing `k`. */
export const weekStartOf = (k: string): string => shift(k, -((parseKey(k).getDay() + 6) % 7));

export const lastDays = (end: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => shift(end, i - n + 1));
