// The drawing sheet: an SVG in a fixed 1200 × 680 coordinate space (the canvas overlay uses the same space).
export const W = 1200;
export const H = 680;
const NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number>;

export function mk<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
}

/** Grid, border, edge ruler ticks and the title block; returns the sheet-number text the chapter machine updates. */
export function drawSheet(g: SVGGElement, tb: { title: string; drawing: string; scale: string }) {
  for (let x = 0; x <= W; x += 20) mk('line', { class: x % 100 ? 'pg-g-minor' : 'pg-g-major', x1: x, y1: 0, x2: x, y2: H }, g);
  for (let y = 0; y <= H; y += 20) mk('line', { class: y % 100 ? 'pg-g-minor' : 'pg-g-major', x1: 0, y1: y, x2: W, y2: y }, g);
  mk('rect', { x: 14, y: 14, width: W - 28, height: H - 28, fill: 'none', stroke: 'var(--pen-2)', 'stroke-width': 1.2 }, g);
  for (let x = 14; x <= W - 14; x += 10) mk('line', { x1: x, y1: 14, x2: x, y2: (x - 14) % 50 ? 19 : 24, stroke: 'var(--pen-3)' }, g);
  const t = mk('g', { class: 'pg-tb', transform: `translate(${W - 334} ${H - 94})` }, g);
  mk('rect', { x: 0, y: 0, width: 320, height: 80 }, t);
  mk('line', { x1: 0, y1: 30, x2: 320, y2: 30 }, t);
  mk('line', { x1: 210, y1: 30, x2: 210, y2: 80 }, t);
  mk('line', { x1: 0, y1: 55, x2: 210, y2: 55 }, t);
  // a line longer than its cell is squeezed to fit, never run into the next cell (mono: each glyph advances 0.6 em
  // plus the letter-spacing, playground.css .pg-tb text / .pg-tb-big)
  const fit = (e: SVGTextElement, s: string, em: number, max: number) => {
    e.textContent = s;
    if (s.length * em > max) {
      e.setAttribute('textLength', String(max));
      e.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  };
  fit(mk('text', { x: 10, y: 20, class: 'pg-tb-big' }, t), tb.title, 13 * 0.64, 300);
  fit(mk('text', { x: 10, y: 47 }, t), tb.drawing, 9 * 0.68, 190);
  fit(mk('text', { x: 10, y: 72 }, t), tb.scale, 9 * 0.68, 190);
  mk('text', { x: 220, y: 50 }, t).textContent = 'SHEET';
  return mk('text', { x: 220, y: 70, class: 'pg-tb-big' }, t);
}
