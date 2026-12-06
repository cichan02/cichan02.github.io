import { esc } from '../util';

/** One quick chip (Report + Goals): orange underline when selected, dimmed future. */
export function chip(c: { label: string; value: string; on?: boolean; dim?: boolean; act?: string }): string {
  return `<button class="qp${c.on ? ' on' : ''}${c.dim ? ' dim' : ''}" data-a="${c.act ?? 'pper'}" data-v="${c.value}">${esc(c.label)}</button>`;
}
