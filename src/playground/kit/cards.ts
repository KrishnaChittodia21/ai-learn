// 3D helpers for the topic scenes (from system-design-learn's kit/iso-prodbeh.ts): readable cards that stand in the
// model, hover specs for things drawn on cards, type-on text, card points for notes placed before the camera arrives,
// and `stations`, which shows one chapter's set of parts and cards and puts the rest away.
import type { Beam, Iso, Plane, Pose, Prism, Trace, Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Color } from '../engine/types';

/** where a point drawn on a `card` (local x, y) lands on the sheet once the camera reaches `p` (notes placed at build time) */
export function cardAt(m: Iso, p: Pose, pl: Plane, lx: number, ly: number) {
  const [ox, oy, oz] = pl.origin;
  const b = ly - pl.h / 2;
  if (!pl.card) return m.atPose(p, ox + lx, oy, oz - b); // a board faces the front
  const q = m.atPose(p, ox + Math.cos(p.az) * lx, oy - Math.sin(p.az) * lx, oz);
  return { x: q.x, y: q.y + b * p.zoom }; // a full-facing card keeps its height on the sheet
}

/** the world point of a spot drawn on a card, now, as a waypoint that hops there (cards turn with the camera) */
export const cardPt = (m: Iso, pl: Plane, lx: number, ly: number): Way => [...m.planePt(pl, lx, ly), 1];

/** make an element drawn on a plane a button: click, Enter or Space */
export function press(el: SVGGElement, fn: () => void) {
  el.style.cursor = 'pointer';
  el.addEventListener('click', fn);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  });
}

/** a text line in a card or group */
export function txt(k: Kit, g: Element, x: number, y: number, s: string, cls = 'pg-note', anchor = 'start') {
  const e = k.mk('text', { class: cls, x, y, 'text-anchor': anchor }, g);
  e.textContent = s;
  return e;
}

/**
 * A card standing in the model: a plane with a paper face and a pen frame. Its local x runs from −w/2 to w/2 (centred
 * on x, y) and local y from 0 (its top edge, at height `z`, default `h`: standing on the floor) down to h.
 * `card` fully faces the viewer (text keeps its shape); `board` stands facing the front. `spec`: a hover tip for it.
 */
export function card(k: Kit, m: Iso, o: { x: number; y: number; w: number; h: number; z?: number; kind?: 'card' | 'board'; frame?: boolean; spec?: string }) {
  // centred, with w 0: content is already drawn centred on x, so only y is shifted; the card turns and sorts about its middle
  const pl = m.plane({ x: o.x, y: o.y, z: (o.z ?? o.h) - o.h / 2, kind: o.kind ?? 'card', face: 'full', centred: true, w: 0, h: o.h, spec: o.spec });
  if (o.frame !== false) k.mk('rect', { class: 'pg-ink', x: -o.w / 2, y: 0, width: o.w, height: o.h, rx: 6 }, pl.g);
  return pl;
}

/** hover / focus spec for an element drawn on a card */
export function tip(k: Kit, el: SVGGElement, spec: string) {
  el.dataset.spec = spec;
  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', spec);
  el.addEventListener('mouseenter', () => k.showTip(el));
  el.addEventListener('focus', () => k.showTip(el));
  el.addEventListener('mouseleave', k.hideTip);
  el.addEventListener('blur', k.hideTip);
  return el;
}

/** write a line letter by letter on the timeline */
export function typeOn(k: Kit, t: gsap.core.Timeline, at: number, el: SVGTextElement | SVGTSpanElement, s: string, color?: Color) {
  const o = { n: 0 };
  t.add(() => {
    el.textContent = '';
    el.style.fill = color ? `var(--${color})` : '';
  }, at);
  t.to(o, { n: s.length, duration: k.reduce() ? 0.01 : Math.min(0.9, 0.1 + s.length * 0.02), ease: 'none', onUpdate: () => void (el.textContent = s.slice(0, Math.round(o.n))) }, at + 0.05);
}

/** fill + stroke a frame element in a tone (null: clear) */
export const tint = (el: SVGElement, c: Color | null, op = 0.2) => {
  el.style.fill = c ? `var(--${c})` : 'none';
  el.style.fillOpacity = String(op);
  el.style.stroke = c ? `var(--${c})` : 'none';
};

/** fade card planes in or out at once (try-it controls, off the build timeline) */
export const show = (k: Kit, on: boolean, ...pls: Plane[]) => pls.forEach((p) => k.clock.to(p, { alpha: on ? 1 : 0, duration: 0.3 }));

/** `n` empty text lines on a card, `gap` apart, to fill in later (`.textContent`) */
export const rows = (k: Kit, g: Element, x: number, y: number, n: number, gap = 22, cls = 'pg-note') =>
  Array.from({ length: n }, (_, i) => txt(k, g, x, y + i * gap, '', cls));

/**
 * One station per chapter on a shared plinth: `add` names a chapter's parts and cards; `show` (on a chapter's build
 * timeline) moves the camera, raises the plinth once, lowers every other station's parts, fades their cards and
 * raises this one's. Parts a try-it control shows or hides go in `add` too, so the next chapter puts them away.
 * Traces and beams a station draws (`lines`) are put away by the other stations; drawing them is the chapter's job.
 */
export function stations(m: Iso, plinth: Prism) {
  const S = new Map<string, { ps: Prism[]; pls: Plane[]; lines: (Trace | Beam)[] }>();
  const unraised = (o: Prism) => o.alpha < 0.99 || o.h < o.H - 0.5;
  return {
    add(name: string, ps: Prism[], pls: Plane[] = [], lines: (Trace | Beam)[] = []) {
      S.set(name, { ps, pls, lines });
    },
    show(t: gsap.core.Timeline, name: string, pose: Pose, fold = false) {
      const mine = S.get(name)!;
      const all = [...S.values()];
      if (fold) m.fold(t, 0, pose);
      else m.pose(t, 0, pose);
      m.raise(t, 0, ...[plinth].filter(unraised));
      m.lower(t, 0, ...all.flatMap((s) => s.ps).filter((o) => !mine.ps.includes(o) && o.alpha > 0.01));
      m.fade(t, 0, false, ...all.flatMap((s) => s.pls).filter((pl) => !mine.pls.includes(pl) && pl.alpha > 0.01));
      const away = all.flatMap((s) => s.lines).filter((l) => !mine.lines.includes(l));
      m.drawTrace(t, 0, false, ...away.filter((l): l is Trace => 'pts' in l && l.draw > 0));
      m.tube(t, 0, false, ...away.filter((l): l is Trace => 'pts' in l && l.tube > 0));
      m.beamOn(t, 0, false, ...away.filter((l): l is Beam => 'from' in l && l.on > 0));
      m.raise(t, 0.3, ...mine.ps.filter(unraised));
      m.fade(t, 0.6, true, ...mine.pls);
    },
  };
}
