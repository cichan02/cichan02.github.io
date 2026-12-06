import { esc } from './util';

/** Filled "Modern Full" 24x24 icon glyphs by key. */
const IC: Record<string, string> = {
  work: '<path d="M9 6.5V5.5a3 3 0 0 1 6 0v1h1.5A2.5 2.5 0 0 1 19 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5V9a2.5 2.5 0 0 1 2.5-2.5H9z"/>',
  study: '<path d="M6 2h12a2 2 0 0 1 2 2v16a1 1 0 0 1-1.55.83L12 16.5l-6.45 4.33A1 1 0 0 1 4 20V4a2 2 0 0 1 2-2z"/>',
  sport: '<path d="M7.5 6h2v12h-2zM4 8.5h2v7H4zM14.5 6h2v12h-2zM18 8.5h2v7h-2zM9.5 10.75h5v2.5h-5z"/>',
  rest: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  home: '<path d="M12 2.6 21 10v9.4a1.6 1.6 0 0 1-1.6 1.6H14v-6.5h-4V21H4.6A1.6 1.6 0 0 1 3 19.4V10z"/>',
  food: '<path d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z"/>',
  road: '<circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="6" r="2.6"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" fill="none" stroke="currentColor" stroke-width="3"/>',
  coffee: '<path d="M4 8.5h12V14a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM16.5 10H18a2.5 2.5 0 0 1 0 5h-1.5v-1.9H18a.6.6 0 0 0 0-1.2h-1.5zM6 2.5h2V6H6zM10.5 2.5h2V6h-2z"/>',
  music: '<path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/>',
  code: '<path d="M9.5 6.5 4 12l5.5 5.5 1.8-1.8L7.6 12l3.7-3.7zM14.5 6.5 12.7 8.3l3.7 3.7-3.7 3.7 1.8 1.8L20 12z"/>',
  heart: '<path d="M12 20.5S4.5 15.7 4.5 10.2a4.25 4.25 0 0 1 7.5-2.75 4.25 4.25 0 0 1 7.5 2.75c0 5.5-7.5 10.3-7.5 10.3z"/>',
  cart: '<path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/>',
  star: '<path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.45 1.1 6.3L12 17l-5.65 3.15 1.1-6.3L2.9 9.4l6.3-.9z"/>',
  leaf: '<path d="M20.5 3.5C9 3.5 4.5 10.5 4.5 19c0 .55.45 1 1 1 8.5 0 15.5-4.5 15-16.5z"/>',
  // Dartboard: two stroked rings and a filled centre (default goal icon).
  target: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="1.3"/>',
  // Crown: three spikes over a base bar (the "all categories" marker).
  crown: '<path d="M3.6 8.2 8 11.2l4-5.4 4 5.4 4.4-3-1.5 8.6H5.1z"/><path d="M5 18.2h14v2.2H5z"/>',
  // "No category": dashed circle.
  uncat: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3.3"/>'
};

export const iconKeys = (): string[] => Object.keys(IC);

/** Tolerate icon values prefixed by an earlier pack experiment ("full:work"). */
export const stripPack = (k: string): string => (k.startsWith('full:') ? k.slice(5) : k);

const icon = (k: string, extra = ''): string =>
  `<svg viewBox="0 0 24 24" fill="currentColor" ${extra}>${IC[stripPack(k)] ?? IC['star']}</svg>`;

/** Trash glyph path, shared by the delete buttons across sheets. */
export const TRASH = '<path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M6 7v13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7M10 11v6M14 11v6"/>';

/** Icon badge from anything carrying a colour and an icon key (activities, goals). */
export const ico = (a: { c: string; i: string }, cls = ''): string =>
  `<span class="ico ${cls}" style="--c:${a.c}">${icon(a.i)}</span>`;

const TABI: Record<string, string> = {
  today: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3.5V7M16 3.5V7"/>',
  report: '<path d="M12 3v9h9"/><path d="M20.6 15A9 9 0 1 1 9 3.4"/>',
  settings: '<path d="M4 7h9M17.5 7H20M4 17h4.5M13 17h7"/><circle cx="15" cy="7" r="2.2"/><circle cx="10.5" cy="17" r="2.2"/>'
};

export const tabIcon = (k: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TABI[k] ?? ''}</svg>`;

export const CH = (d: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${esc(d)}"/></svg>`;

/** Like CH, but takes arbitrary inner SVG markup (several paths, rects…). */
export const SVG = (inner: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

export const X = CH('M6 6l12 12M18 6L6 18');
export { icon };
