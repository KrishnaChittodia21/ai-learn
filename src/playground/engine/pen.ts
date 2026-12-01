// The drafting pen: strokes draw themselves on with a glowing nib, notes are handwritten on leader lines,
// dimension lines measure between two points.
import { gsap } from 'gsap';
import type { Clock } from './clock';
import { mk } from './svg';
import type { Color, Pt } from './types';

export type Nib = { x: number; y: number; on: boolean };

export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const hide = <E extends SVGElement>(el: E) => {
  el.style.visibility = 'hidden';
  return el;
};

export function createPen(clock: Clock, nib: Nib, notes: SVGGElement) {
  const fadeIn = (el: Element, d = 0.4) => clock.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: d });

  function draft(el: SVGGeometryElement, dur = 0.9) {
    const len = el.getTotalLength();
    const o = { p: 0 };
    return clock.fromTo(
      o,
      { p: 0 },
      {
        p: 1,
        duration: reduceMotion() ? 0.01 : dur,
        ease: 'power1.inOut',
        onStart() {
          el.style.strokeDasharray = `${len} ${len}`;
          el.style.strokeDashoffset = String(len);
          el.style.visibility = 'visible';
        },
        onUpdate() {
          el.style.strokeDashoffset = String(len * (1 - o.p));
          const pt = el.getPointAtLength(len * o.p);
          nib.x = pt.x;
          nib.y = pt.y;
          nib.on = o.p < 1;
        },
        onComplete() {
          nib.on = false;
          el.style.strokeDasharray = '';
          el.style.strokeDashoffset = '';
        },
      },
    );
  }

  /** A pencil note: a dot, a leader line drafted from `from` to `to`, then the lines written letter by letter. */
  function note(tl: gsap.core.Timeline, t: number, from: Pt, to: Pt, lines: string[], color?: Color) {
    const g = mk('g', {}, notes);
    const right = to.x >= from.x;
    const lead = hide(mk('path', { class: 'pg-ink-thin', d: `M${from.x},${from.y} L${to.x},${to.y} h${right ? 24 : -24}` }, g));
    const dot = mk('circle', { cx: from.x, cy: from.y, r: 3, fill: 'var(--nib)' }, g);
    gsap.set(dot, { autoAlpha: 0 });
    const tx = mk('text', { class: 'pg-note', x: to.x + (right ? 30 : -30), y: to.y + 4, 'text-anchor': right ? 'start' : 'end' }, g);
    const spans = lines.map((ln, i) => {
      const s = mk('tspan', { x: tx.getAttribute('x') ?? 0, dy: i ? 18 : 0 }, tx);
      if (i === 0 && color) {
        s.setAttribute('class', 'pg-note-k');
        s.style.fill = `var(--${color})`;
      }
      return { s, full: ln };
    });
    tl.add(() => gsap.set(dot, { autoAlpha: 1 }), t).add(draft(lead, 0.5), t);
    spans.forEach(({ s, full }, i) => {
      const o = { n: 0 };
      tl.to(
        o,
        {
          n: full.length,
          duration: reduceMotion() ? 0.01 : Math.min(1.1, full.length * 0.022),
          ease: 'none',
          onUpdate: () => {
            s.textContent = full.slice(0, Math.round(o.n));
          },
        },
        t + 0.45 + i * 0.25,
      );
    });
    return g;
  }

  /** A dimension line offset `off` px from the segment a→b, with extension lines, arrowheads and a label. */
  function dim(tl: gsap.core.Timeline, t: number, a: Pt, b: Pt, text: string, off = 26) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const nx = (-dy / len) * off;
    const ny = (dx / len) * off;
    const A = { x: a.x + nx, y: a.y + ny };
    const B = { x: b.x + nx, y: b.y + ny };
    const ang = Math.atan2(dy, dx);
    const k = 8;
    const head = (p: Pt, s: 1 | -1) => {
      const end = (da: number) => `${p.x + Math.cos(ang + da) * k * s},${p.y + Math.sin(ang + da) * k * s}`;
      return `M${end(s * 0.4)} L${p.x},${p.y} L${end(-s * 0.4)}`;
    };
    const g = mk('g', {}, notes);
    const ext = hide(
      mk('path', { class: 'pg-dim', d: `M${a.x},${a.y} L${A.x + nx * 0.3},${A.y + ny * 0.3} M${b.x},${b.y} L${B.x + nx * 0.3},${B.y + ny * 0.3}`, 'stroke-dasharray': '3 3', opacity: 0.6 }, g),
    );
    const line = hide(mk('path', { class: 'pg-dim', d: `M${A.x},${A.y} L${B.x},${B.y}` }, g));
    const heads = mk('path', { class: 'pg-dim', d: `${head(A, 1)} ${head(B, -1)}` }, g);
    gsap.set(heads, { autoAlpha: 0 });
    const tx = mk('text', { class: 'pg-dim-t', x: (A.x + B.x) / 2 + nx * 0.7, y: (A.y + B.y) / 2 + ny * 0.7 + 4, 'text-anchor': 'middle' }, g);
    tx.textContent = text;
    gsap.set(tx, { autoAlpha: 0 });
    tl.add(draft(ext, 0.3), t).add(draft(line, 0.6), t + 0.2).add(fadeIn(heads, 0.2), t + 0.75).add(fadeIn(tx, 0.3), t + 0.8);
    return g;
  }

  return { draft, fadeIn, note, dim };
}
