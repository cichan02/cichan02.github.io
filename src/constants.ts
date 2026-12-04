import type { Activity } from './types';

/** Timeline pixels per 10 minutes. */
export const PX = 12;
/** Timeline start: 06:00. */
export const D0 = 360;
/** Timeline end: 24:00. */
export const D1 = 1440;

/** Id of the built-in fallback category for entries of trashed categories. */
export const UNCAT = 'uncat';

export const ACT0: Activity[] = [
  { id: 'work', n: 'Work', c: '#3B7BF6', i: 'work', arch: false, subs: [] },
  { id: 'study', n: 'Study', c: '#8B6BE0', i: 'study', arch: false, subs: [] },
  { id: 'sport', n: 'Sport', c: '#FF6B4A', i: 'sport', arch: false, subs: [] },
  { id: 'rest', n: 'Rest', c: '#30B88A', i: 'rest', arch: false, subs: [] },
  { id: 'home', n: 'Errands', c: '#F2A900', i: 'home', arch: false, subs: [] },
  { id: 'food', n: 'Meals', c: '#E26FA6', i: 'food', arch: false, subs: [] },
  { id: 'road', n: 'Commute', c: '#8E96A3', i: 'road', arch: false, subs: [] }
];

export const SW = ['#3B7BF6', '#8B6BE0', '#FF6B4A', '#30B88A', '#F2A900', '#E26FA6', '#8E96A3', '#14A9B8', '#9A6A3A', '#D94B6B'];
