import { actOf } from './state';
import { hm } from './dates';
import { ico } from './icons';
import { esc } from './util';
import type { DonutItem, StatsResult } from './types';

/** Activity totals map → sorted donut items (ids kept for tap handling). */
export const toItems = (map: Record<string, number>): DonutItem[] =>
  Object.entries(map)
    .map(([id, v]) => ({ l: actOf(id).n, v, c: actOf(id).c, id }))
    .sort((a, b) => b.v - a.v);

/** Small donut with center text and optional sub-caption. */
export function donut(items: DonutItem[], center: string, sub: string): string {
  const total = items.reduce((s, i) => s + i.v, 0);
  const r = 42, C = 2 * Math.PI * r;
  let off = 0, segs = '', k = 0;
  const track = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--soft)" stroke-width="15"/>`;
  if (total > 0) {
    for (const it of items) {
      if (it.v <= 0) continue;
      const len = (it.v / total) * C, d = Math.max(len - 2, 0.6);
      segs += `<circle class="seg-c" style="--d:${d.toFixed(2)};--C:${C.toFixed(2)};--i:${k++}" cx="60" cy="60" r="${r}" fill="none" stroke="${it.c}" stroke-width="15" stroke-linecap="round" stroke-dasharray="${d.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"><title>${esc(it.l)}: ${hm(it.v)}</title></circle>`;
      off += len;
    }
  }
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(sub)}">${track}${segs}<text x="60" y="${sub ? 61 : 65}" class="dc">${esc(center)}</text>${sub ? `<text x="60" y="73" class="ds">${esc(sub)}</text>` : ''}</svg>`;
}

export const pie = (items: DonutItem[], center: string, sub: string, cap: string): string =>
  `<div class="pie">${donut(items, center, sub)}<div class="cap">${esc(cap)}</div></div>`;

/** Large breakdown donut with percent labels; segments tap to focus a category. */
export function bigDonut(items: DonutItem[], sel?: string | null): string {
  const total = items.reduce((s, i) => s + i.v, 0);
  const r = 70, C = 2 * Math.PI * r, W = 34;
  let segs = '', labels = '', off = 0;
  for (const it of items) {
    if (it.v <= 0) continue;
    const f = it.v / total, len = f * C;
    const dim = sel && it.id && it.id !== sel;
    segs += `<circle class="bseg${dim ? ' dim' : ''}" data-a="rcat" data-v="${esc(it.id ?? '')}" cx="100" cy="100" r="${r}" fill="none" stroke="${it.c}" stroke-width="${W}" stroke-dasharray="${Math.max(len - 2, 0.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 100 100)"/>`;
    if (f >= 0.07) {
      const a = 2 * Math.PI * (off + len / 2) / C - Math.PI / 2;
      const pv = f * 100;
      labels += `<text x="${(100 + r * Math.cos(a)).toFixed(1)}" y="${(100 + r * Math.sin(a)).toFixed(1)}" class="dl${dim ? ' dim' : ''}" data-a="rcat" data-v="${esc(it.id ?? '')}">${pv >= 9.95 ? Math.round(pv) : pv.toFixed(1)}%</text>`;
    }
    off += len;
  }
  const track = total ? '' : `<circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--soft)" stroke-width="${W}"/>`;
  return `<svg viewBox="0 0 200 200" style="width:100%;max-width:330px;display:block;margin:0 auto" role="img">${track}${segs}${labels}</svg>`;
}

/** Plan vs actual bars per activity. */
export function planFactRows(st: StatsResult, emptyMsg: string): string {
  const ids = [...new Set([...Object.keys(st.P), ...Object.keys(st.A)])];
  const rows = ids.map(id => ({ id, p: st.P[id] ?? 0, a: st.A[id] ?? 0 })).sort((x, y) => (y.p + y.a) - (x.p + x.a));
  if (!rows.length) return `<div class="mute" style="margin-top:6px">${esc(emptyMsg)}</div>`;
  const maxV = Math.max(1, ...rows.map(r => Math.max(r.p, r.a)));
  return rows.map(r => `
    <div style="margin-top:12px"><div class="row">${ico(actOf(r.id))}<b>${esc(actOf(r.id).n)}</b><span class="sp"></span><span class="small mute">plan ${hm(r.p)} · <b style="color:var(--ink)">actual ${hm(r.a)}</b></span></div>
    <div class="bar" style="--c:${actOf(r.id).c}"><i style="width:${(r.a / maxV) * 100}%"></i><b style="left:calc(${Math.min(99, (r.p / maxV) * 100)}% - 1px)"></b></div></div>`).join('');
}
