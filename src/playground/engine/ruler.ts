// A log-scale instrument on the sheet's left edge: a filled bar and a big readout measure one number
// (a trip's latency, a p95). Log scale, because the interesting differences span three decades.
import type { Clock } from './clock';
import { mk } from './svg';
import type { Color } from './types';

export interface RulerSpec {
  /** lowest and highest value on the scale (one decade per third of its height) */
  lo: number;
  hi: number;
  ticks: number[];
  title: string;
  top?: number;
  bot: number;
  /** the big readout (default `"<v> ms"`) */
  fmt?: (v: number) => string;
  /** tick labels (default ms, seconds from 1000) */
  tick?: (v: number) => string;
}

const msTick = (v: number) => (v >= 1000 ? `${v / 1000} S` : String(v));

export function createRuler(
  clock: Clock,
  parent: SVGGElement,
  { lo, hi, ticks, title, top = 120, bot, fmt = (v) => `${Math.round(v)} ms`, tick = msTick }: RulerSpec,
) {
  const x = 52;
  const g = mk('g', {}, parent);
  const yOf = (v: number) => bot - (Math.log10(Math.max(lo, v) / lo) / Math.log10(hi / lo)) * (bot - top);
  mk('line', { x1: x, y1: top, x2: x, y2: bot, stroke: 'var(--pen-2)', 'stroke-width': 1.2 }, g);
  for (const v of ticks) {
    const y = yOf(v);
    mk('line', { x1: x - 6, y1: y, x2: x, y2: y, stroke: 'var(--pen-2)' }, g);
    mk('text', { class: 'pg-ruler-t', x: x + 8, y: y + 3 }, g).textContent = tick(v);
  }
  mk('text', { class: 'pg-lbl-s', x: x - 10, y: top - 16 }, g).textContent = title;
  const fill = mk('line', { x1: x, y1: bot, x2: x, y2: bot, stroke: 'var(--cyan)', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
  const val = mk('text', { class: 'pg-ruler-v', x: x - 12, y: bot + 40 }, g);
  val.textContent = '—';
  const o = { v: lo };

  /** show `v` at once; 0 reads as "no reading" */
  function set(v: number, color: Color = 'cyan') {
    o.v = v || lo;
    fill.style.stroke = `var(--${color})`;
    fill.setAttribute('y2', String(v ? yOf(v) : bot));
    val.textContent = v ? fmt(v) : '—';
    val.style.fill = color === 'cyan' ? '' : `var(--${color})`;
  }
  return {
    g,
    x,
    bot,
    set,
    /** sweep the reading to `v` */
    to: (v: number, color: Color = 'cyan', dur = 0.9) => clock.to(o, { v, duration: dur, ease: 'power2.out', onUpdate: () => set(o.v, color) }),
    reset: () => set(0),
  };
}

export type Ruler = ReturnType<typeof createRuler>;
