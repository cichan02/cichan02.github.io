import { describe, expect, it } from 'vitest';
import { actsView } from '../src/views/settings';
import { reviewView } from '../src/views/report';
import { TODAY } from '../src/dates';
import { state } from '../src/state';
import { SW } from '../src/constants';

describe('actsView custom color picker', () => {
  it('renders the custom color swatch with a native color input', () => {
    state.newColor = SW[0] ?? '#3B7BF6';
    const html = actsView();
    expect(html).toContain('id="na-color-sw"');
    expect(html).toContain('type="color"');
    // preset selected: swatch not marked .on
    expect(html).not.toMatch(/class="swc[^"]*on"/);
  });

  it('marks the swatch selected when the color is outside the palette', () => {
    state.newColor = '#123ABC';
    const html = actsView();
    expect(html).toMatch(/class="swc on"/);
    expect(html).toContain('value="#123ABC"');
  });

  it('falls back to the first palette color for invalid values', () => {
    state.newColor = 'not-a-color';
    const html = actsView();
    expect(html).toMatch(/value="#3B7BF6"/);
  });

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
