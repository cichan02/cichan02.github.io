import type { Period } from './types';
import { pad } from './dates';

/** The compact wire format carried by data-v attributes:
 *  `d:YYYY-MM-DD`, `w:YYYY-MM-DD` (a Monday), `m:YYYY-MM`, `y:YYYY`,
 *  `rN` (last N days), `all`. Custom ranges are never encoded. */
export function encodePeriod(p: Period): string {
  switch (p.t) {
    case 'day': return 'd:' + p.day;
    case 'week': return 'w:' + p.day;
    case 'month': return 'm:' + p.y + '-' + pad(p.m + 1);
    case 'year': return 'y:' + p.y;
    case 'range': return 'r' + p.n;
    case 'all': return 'all';
    case 'custom': return '';
  }
}

/** Inverse of encodePeriod for values the UI can carry; null otherwise. */
export function decodePeriod(v: string | null): Period | null {
  if (!v) return null;
  if (v === 'all') return { t: 'all' };
  if (v.startsWith('d:')) return { t: 'day', day: v.slice(2) };
  if (v.startsWith('w:')) return { t: 'week', day: v.slice(2) };
  if (v.startsWith('m:')) {
    const [y, m] = v.slice(2).split('-').map(Number);
    return { t: 'month', y: y ?? 1970, m: (m ?? 1) - 1 };
  }
  if (v.startsWith('y:')) return { t: 'year', y: Number(v.slice(2)) };
  if (v.startsWith('r')) {
    const n = Number(v.slice(1));
    return Number.isFinite(n) ? { t: 'range', n } : null;
  }
  return null;
}
