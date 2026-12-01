// The 3D model: "the blueprint becomes a model". Parts are prisms on a raised plinth, drawn in an isometric-style
// projection with three shaded faces and the same pens as the flat drawings. A camera (azimuth, tilt, zoom, focus)
// moves per chapter and the learner can drag to orbit. Requests are packets that hop in arcs between roofs and glide
// along floor traces, with a shadow under them.
//
// Rules that keep it in step with the chapter machine:
// - everything a chapter BUILDS goes on its timeline (`raise`, `drawTrace`, `pose`, `tube`, `beamOn`), so a
//   fast-forwarded chapter ends in the same 3D state;
// - live motion (`send`, `float`, `tag`) runs on the playground clock and is wiped by `clear()` at chapter change;
// - colours are CSS tokens (playground.css), so both themes work.
import { gsap } from 'gsap';
import type { Clock } from './clock';
import { reduceMotion } from './pen';
import { mk } from './svg';
import type { Color, Pt } from './types';

/** camera: turn (az), tilt (el, π/2 = plan), zoom, the world point it looks at (fx, fy) and, optionally, where that
 *  point sits on the sheet (cx, cy; default the sheet centre) — useful for tall models */
export type Pose = { az: number; el: number; zoom: number; fx: number; fy: number; cx?: number; cy?: number };
/** looking straight down: the flat plan the model folds up from */
export const PLAN: Pose = { az: 0, el: Math.PI / 2, zoom: 0.62, fx: 0, fy: 0 };
export type Tone = Color | 'grey' | '';
/** a waypoint: x, y (floor), z (height) and 1 if the packet should hop up in an arc to reach it */
export type Way = [number, number, number, (0 | 1)?];
type XY = [number, number];

export interface PrismSpec {
  x: number;
  y: number;
  /** footprint corners relative to (x, y), in order around the shape */
  base: XY[];
  /** full height once raised */
  h: number;
  /** height of the floor it stands on (floating parts > 0) */
  z0?: number;
  label?: string;
  sub?: string;
  /** hover / focus text, also the accessible name */
  spec?: string;
  tone?: Tone;
  /** false: no soft shadow on the floor */
  shadow?: boolean;
  /** where the label sits: above the roof (default), in front of the part's base, or below it */
  labelAt?: 'top' | 'front' | 'below' | 'side';
  /** nudge the label sideways (sheet units), e.g. to clear a neighbour */
  labelDx?: number;
  /** a large low slab that parts stand on: always drawn behind the parts (painter's order) */
  ground?: boolean;
  /** nudge in the painter's order (+ = drawn later, in front) */
  depthBias?: number;
  /** face fill once raised, 0–1 (glass parts: ~0.25); default 1 */
  glass?: number;
  /** what the part looks like; picked from the label when left out ('none' keeps a plain block) */
  look?: Look;
}
/** person / people / phone / pc / laptop / robot / doc / globe / bucket / car / camera stand as upright figures; server / db / queue keep their block and gain
 *  detail. A part with no label (a crowd's heads, a token) only gets a look when the topic sets one. */
export type Look = Fig | 'server' | 'db' | 'queue' | 'none';
const PHONE = /\b(phone|mobile)\b(?! ?book)/;
const LOOKS: [Look, RegExp][] = [
  ['people', /^(users|customers|viewers|shoppers|buyers|riders|players|people|readers|followers|fans|crowd)( |$)/],
  ['person', /^(user|customer|viewer|shopper|buyer|rider|driver|player|reader|follower|fan|you|attacker|admin|author|sender|recipient|caller|human)( |$)/],
  ['phone', PHONE],
  ['laptop', /^laptops?( |$)/],
  ['pc', /^(client|clients|browser|desktop|frontend|pc)( |$)/],
  ['robot', /\b(llm|bot|chatbot)s?\b/],
  ['globe', /^(internet|the internet|web|world)( |$)/],
  ['doc', /^(file|document|doc|pdf)s?( |$)/],
  ['bucket', /\b(bucket|s3|object store|object storage)\b/],
  ['queue', /\b(queue|kafka|broker|stream|bus|outbox)s?\b/],
  ['db', /\b(database|db|postgres|mysql|replica|primary|shard|sql|mongo|dynamo|cassandra|redis|cache|memcached)s?\b/],
  ['server', /\b(server|app|api|service|worker|gateway|backend|origin|host|lb|load balancer|proxy|cdn|edge|coordinator|router|ingress|dns|producer|consumer|publisher|subscriber|pod)s?\b/],
];
const match = (t: string) => LOOKS.find(([, re]) => re.test(t))?.[0] ?? 'none';
/** the look a part gets from its label (the sub-line only when the label says nothing, and only to turn a client into a
 *  phone): nothing on slabs or very large parts; queue dividers need a block */
export function lookOf(s: Pick<PrismSpec, 'label' | 'sub' | 'base' | 'h'>): Look {
  const ext = Math.max(...s.base.map((p) => Math.abs(p[0])), ...s.base.map((p) => Math.abs(p[1]))) * 2;
  if (!s.label || s.h < 6 || ext > 160) return 'none';
  const sub = (s.sub ?? '').toLowerCase();
  let look = match(s.label.toLowerCase().trim());
  if (look === 'pc' && PHONE.test(sub)) look = 'phone';
  if (look === 'none') look = match(sub);
  if (look === 'queue') return s.base.length === 4 ? look : 'none';
  return look;
}
/** figure art in its own units: feet at (0, 0), 100 tall, `w` wide; class t / l / r take the part's face colours */
const PERSON = '<path class="pg-iso-f l" d="M-25,0V-36Q-25,-58 0,-58V0Z"/><path class="pg-iso-f r" d="M0,-58Q25,-58 25,-36V0Z"/><circle class="pg-iso-f t" cy="-76" r="15"/>';
const FIGS = {
  person: { w: 52, svg: PERSON },
  people: { w: 104, svg: `<g transform="translate(-26 -6) scale(.82)">${PERSON}</g><g transform="translate(26 -6) scale(.82)">${PERSON}</g>${PERSON}` },
  phone: {
    w: 46,
    svg: '<rect class="pg-iso-f r" x="-23" y="-100" width="46" height="100" rx="9"/><rect class="pg-iso-f t" x="-18" y="-92" width="36" height="78" rx="3"/><path class="pg-iso-dress" d="M-5,-96H5M-7,-7H7M-12,-82H8M-12,-72H12M-12,-62H2"/>',
  },
  pc: {
    w: 96,
    svg: '<path class="pg-iso-f l" d="M-7,-30H7L10,-6H-10Z"/><rect class="pg-iso-f l" x="-28" y="-7" width="56" height="7" rx="3"/><rect class="pg-iso-f r" x="-48" y="-100" width="96" height="70" rx="6"/><rect class="pg-iso-f t" x="-42" y="-94" width="84" height="52" rx="2"/><path class="pg-iso-led" d="M-37,-88h.01M-31,-88h.01M-25,-88h.01"/><path class="pg-iso-dress" d="M-36,-78H20M-36,-68H30M-36,-58H6"/>',
  },
  laptop: {
    w: 108,
    svg: '<rect class="pg-iso-f r" x="-42" y="-74" width="84" height="58" rx="4"/><rect class="pg-iso-f t" x="-37" y="-69" width="74" height="47" rx="2"/><path class="pg-iso-f l" d="M-50,-16H50L54,0H-54Z"/><path class="pg-iso-dress" d="M-30,-60H16M-30,-50H26M-30,-40H4M-10,-8H10"/>',
  },
  robot: {
    w: 60,
    svg: '<path class="pg-iso-dress" d="M0,-100V-90"/><rect class="pg-iso-f r" x="-22" y="-90" width="44" height="30" rx="8"/><rect class="pg-iso-f l" x="-27" y="-56" width="54" height="44" rx="6"/><rect class="pg-iso-f t" x="-15" y="-48" width="30" height="16" rx="3"/><rect class="pg-iso-f l" x="-18" y="-10" width="36" height="10" rx="3"/><path class="pg-iso-led" d="M0,-101h.01M-9,-75h.01M9,-75h.01"/>',
  },
  doc: {
    w: 64,
    svg: '<path class="pg-iso-f r" d="M-30,-100H12L30,-82V0H-30Z"/><path class="pg-iso-f t" d="M12,-100V-82H30Z"/><path class="pg-iso-dress" d="M-20,-76H6M-20,-62H20M-20,-48H20M-20,-34H20M-20,-20H4"/>',
  },
  globe: {
    w: 100,
    svg: '<circle class="pg-iso-f r" cy="-50" r="48"/><path class="pg-iso-f l" d="M0,-98A48,48 0 0 0 0,-2Z"/><path class="pg-iso-dress" d="M0,-98V-2M-48,-50H48M-38,-80Q0,-70 38,-80M-38,-20Q0,-30 38,-20M0,-98Q-30,-50 0,-2M0,-98Q30,-50 0,-2"/>',
  },
  bucket: {
    w: 88,
    svg: '<path class="pg-iso-f r" d="M-40,-82L-30,0H30L40,-82Z"/><path class="pg-iso-f l" d="M-40,-82L-30,0H0V-82Z"/><ellipse class="pg-iso-f t" cy="-82" rx="40" ry="11"/><path class="pg-iso-dress" d="M-37,-56Q0,-48 37,-56M-34,-28Q0,-20 34,-28"/>',
  },
  car: {
    w: 120,
    svg: '<path class="pg-iso-f r" d="M-58,-14V-30Q-56,-37 -46,-38L-30,-40L-16,-58H22L38,-40L52,-37Q58,-35 58,-28V-14Z"/><path class="pg-iso-f t" d="M-12,-54H5V-42H-24ZM10,-54H20L31,-42H10Z"/><circle class="pg-iso-f l" cx="-32" cy="-13" r="12"/><circle class="pg-iso-f l" cx="32" cy="-13" r="12"/><path class="pg-iso-led" d="M54,-31h.01"/>',
  },
  camera: {
    w: 100,
    svg: '<path class="pg-iso-dress" d="M-8,-30L-28,0M-8,-30L12,0M-8,-30V0"/><rect class="pg-iso-f r" x="-46" y="-78" width="76" height="48" rx="6"/><path class="pg-iso-f l" d="M30,-66L50,-76V-32L30,-42Z"/><circle class="pg-iso-f t" cx="-8" cy="-54" r="15"/><circle class="pg-iso-f l" cx="-8" cy="-54" r="7"/><path class="pg-iso-led" d="M20,-70h.01"/>',
  },
} satisfies Record<string, { w: number; svg: string }>;
type Fig = keyof typeof FIGS;
const isFig = (l: Look): l is Fig => l in FIGS;
export interface Prism {
  x: number;
  y: number;
  z0: number;
  base: XY[];
  H: number;
  /** animated: current height, lift (hover / float), face fill and opacity */
  h: number;
  lift: number;
  fill: number;
  alpha: number;
  g: SVGGElement;
  sides: SVGPolygonElement[];
  top: SVGPolygonElement;
  lt?: SVGTextElement;
  ls?: SVGTextElement;
  shade?: SVGPolygonElement;
  depth: number;
  /** hover / focus lift, kept apart from \`lift\` so a topic's own lift is never overwritten */
  hover: number;
  labelAt: 'top' | 'front' | 'below' | 'side';
  labelDx: number;
  /** the label group on the top label layer (every part on the model's own layer) */
  lg?: SVGGElement;
  ground: boolean;
  depthBias: number;
  glass: number;
  look: Look;
  /** the upright figure (person, phone, pc) drawn instead of the block */
  fig?: SVGGElement;
  /** rack slots, disk rings or queue dividers on the block's faces, and its status lights */
  dress?: SVGPathElement;
  led?: SVGPathElement;
}
export interface Trace {
  pts: XY[];
  draw: number;
  tube: number;
  el: SVGPathElement;
  tubeEl: SVGPathElement;
  hiEl: SVGPathElement;
  dashed: boolean;
}
export interface Beam {
  from: () => [number, number, number];
  to: () => [number, number, number];
  on: number;
  el: SVGLineElement;
}
/** a flat surface in the model that ordinary SVG is drawn onto, in its own units (1 unit = 1 world unit) */
export interface Plane {
  /** draw into this group with plain SVG (text, rects, paths …); local x runs along `u`, local y along `v` */
  g: SVGGElement;
  origin: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
  alpha: number;
  lift: number;
  /** sorted with the parts by depth (a standing board); false: painted on the floor under everything */
  sorted: boolean;
  /** turns to face the viewer every frame */
  card: boolean;
  /** 'full': a card that faces the viewer fully (not foreshortened by the tilt), so text keeps its shape */
  face: 'turn' | 'full';
  /** the plane is centred on its origin (content is still drawn from 0, 0 to w, h), so a card turns about its middle */
  centred: boolean;
  /** local size, for depth sorting */
  w: number;
  h: number;
  depth: number;
}
interface Floor {
  p: Prism;
  w: number;
  d: number;
  step: number;
  grid: SVGPathElement;
  lbl?: SVGTextElement;
}
interface Packet {
  segs: { a: Way; b: Way; len: number; at: number; hop: number }[];
  tot: number;
  t: number;
  hit: number;
  el: SVGCircleElement;
  sh: SVGEllipseElement;
  tw: gsap.core.Tween;
}
export interface Tag {
  x: number;
  y: number;
  z: number;
  g: SVGGElement;
  r: SVGRectElement;
  t: SVGTextElement;
  w: number;
}

export interface IsoDeps {
  layer: SVGGElement;
  svg: SVGSVGElement;
  defs: SVGDefsElement;
  notes: SVGGElement;
  clock: Clock;
  burst: (x: number, y: number, color: Color, n?: number) => void;
  showTip: (g: SVGGElement) => void;
  hideTip: () => void;
}

export const rect = (w: number, d: number): XY[] => [
  [-w / 2, -d / 2],
  [w / 2, -d / 2],
  [w / 2, d / 2],
  [-w / 2, d / 2],
];
export const hex = (r: number): XY[] => [...Array(6)].map((_, i) => [Math.cos((i * Math.PI) / 3 + Math.PI / 6) * r, Math.sin((i * Math.PI) / 3 + Math.PI / 6) * r] as XY);
/** a round footprint (databases, disks): a many-sided prism */
export const cyl = (r: number, n = 14): XY[] => [...Array(n)].map((_, i) => [Math.cos((i * 2 * Math.PI) / n) * r, Math.sin((i * 2 * Math.PI) / n) * r] as XY);

let uid = 0;

/** a pose with its focus point filled in (the sheet centre unless the pose says otherwise) */
const full = (p: Pose) => ({ cx: 600, cy: 340, ...p });

export function createIso(d: IsoDeps, home: Pose) {
  const id = `iso${++uid}`;
  const cam = full(home);
  const pose0 = full(home);
  const g = () => mk('g', {}, d.layer);
  d.layer.classList.add('pg-iso');
  // lbl: every part's label lives above all parts, so a part in front never covers it
  const L = { plinth: g(), floor: g(), trace: g(), shadow: g(), obj: g(), lbl: g(), fx: g() };
  const glow = mk('filter', { id: `${id}-glow`, x: '-100%', y: '-100%', width: '300%', height: '300%' }, d.defs);
  mk('feGaussianBlur', { stdDeviation: 2.6, result: 'b' }, glow);
  const merge = mk('feMerge', {}, glow);
  mk('feMergeNode', { in: 'b' }, merge);
  mk('feMergeNode', { in: 'SourceGraphic' }, merge);
  mk('feGaussianBlur', { stdDeviation: 9 }, mk('filter', { id: `${id}-soft`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, d.defs));

  const objs: Prism[] = [];
  const planes: Plane[] = [];
  const floors: Floor[] = [];
  const traces: Trace[] = [];
  const beams: Beam[] = [];
  const packets = new Set<Packet>();
  const tags = new Set<Tag>();

  /* ---------- projection ---------- */
  const project = (k: ReturnType<typeof full>, x: number, y: number, z: number): [number, number, number] => {
    x -= k.fx;
    y -= k.fy;
    const c = Math.cos(k.az);
    const s = Math.sin(k.az);
    const rx = x * c - y * s;
    const ry = x * s + y * c;
    const se = Math.sin(k.el);
    const ce = Math.cos(k.el);
    return [k.cx + rx * k.zoom, k.cy + (ry * se - z * ce) * k.zoom, ry * ce + z * se];
  };
  const P = (x: number, y: number, z: number) => project(cam, x, y, z);
  /** where a 3D point is on the sheet now (for notes, bursts, readouts) */
  const at = (x: number, y: number, z = 0): Pt => {
    const [px, py] = P(x, y, z);
    return { x: px, y: py };
  };
  /** where a 3D point WILL be on the sheet once the camera reaches \`pose\` (place notes at build time) */
  const atPose = (pose: Pose, x: number, y: number, z = 0): Pt => {
    const [px, py] = project(full(pose), x, y, z);
    return { x: px, y: py };
  };
  const pts = (a: number[][]) => a.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const pathOf = (ps: XY[], z: number) => 'M' + ps.map(([x, y]) => P(x, y, z).slice(0, 2).map((v) => v.toFixed(1)).join(',')).join('L');

  /* ---------- parts ---------- */
  function prism(s: PrismSpec, parent: SVGGElement = L.obj): Prism {
    const o = { x: s.x, y: s.y, z0: s.z0 ?? 0, base: s.base, H: s.h, h: 0, lift: 0, hover: 0, fill: 0, alpha: 0, depth: 0, labelAt: s.labelAt ?? 'top', labelDx: s.labelDx ?? 0, ground: !!s.ground, depthBias: s.depthBias ?? 0, glass: s.glass ?? 1, g: mk('g', { class: 'pg-iso-obj' }, parent) } as Prism;
    o.g.style.opacity = '0';
    o.sides = s.base.map(() => mk('polygon', { class: 'pg-iso-f' }, o.g));
    o.top = mk('polygon', { class: 'pg-iso-f t' }, o.g);
    o.look = parent === L.obj && !o.ground ? (s.look ?? lookOf(s)) : 'none';
    if (isFig(o.look)) {
      o.fig = mk('g', { class: 'pg-iso-fig' }, o.g);
      o.fig.innerHTML = FIGS[o.look].svg;
      o.top.style.display = 'none';
      o.sides.forEach((e) => (e.style.display = 'none'));
    } else if (o.look !== 'none') {
      o.dress = mk('path', { class: 'pg-iso-dress' }, o.g);
      if (o.look !== 'queue') o.led = mk('path', { class: 'pg-iso-led' }, o.g);
    }
    if (s.label) {
      o.lt = mk('text', { class: 'pg-lbl', 'text-anchor': 'middle' }, o.g);
      o.lt.textContent = s.label;
    }
    if (s.sub) {
      o.ls = mk('text', { class: 'pg-lbl-s', 'text-anchor': 'middle' }, o.g);
      o.ls.textContent = s.sub;
    }
    if (parent === L.obj) {
      o.lg = mk('g', {}, L.lbl);
      if (o.lt) o.lg.appendChild(o.lt);
      if (o.ls) o.lg.appendChild(o.ls);
    }
    if (s.tone) tone(o, s.tone);
    if (s.spec) {
      o.g.dataset.spec = s.spec;
      o.g.setAttribute('tabindex', '0');
      o.g.setAttribute('role', 'img');
      o.g.setAttribute('aria-label', s.spec);
      const on = () => {
        gsap.to(o, { hover: 7, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
        d.showTip(o.g);
      };
      const off = () => {
        gsap.to(o, { hover: 0, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
        d.hideTip();
      };
      o.g.addEventListener('mouseenter', on);
      o.g.addEventListener('mouseleave', off);
      o.g.addEventListener('focus', on);
      o.g.addEventListener('blur', off);
    }
    if (parent === L.obj) {
      objs.push(o);
      if (s.shadow !== false) o.shade = mk('polygon', { class: 'pg-iso-shade', filter: `url(#${id}-soft)` }, L.shadow);
    }
    return o;
  }
  const box = (s: Omit<PrismSpec, 'base'> & { w: number; d: number }) => prism({ ...s, base: rect(s.w, s.d) });

  /** the raised plinth everything stands on, with a drafting grid on top and a caption along its front edge */
  function floor(s: { x: number; y: number; w: number; d: number; label?: string; step?: number; h?: number }) {
    const p = prism({ x: s.x, y: s.y, base: rect(s.w, s.d), h: s.h ?? 16, z0: -(s.h ?? 16), shadow: false }, L.plinth);
    p.g.classList.add('plinth');
    const f: Floor = { p, w: s.w, d: s.d, step: s.step ?? 40, grid: mk('path', { class: 'pg-iso-grid' }, L.floor) };
    if (s.label) {
      f.lbl = mk('text', { class: 'pg-lbl-s' }, L.floor);
      f.lbl.textContent = s.label;
    }
    floors.push(f);
    return p;
  }

  /**
   * A flat surface for drawings that read best flat (timelines, charts, tables, sequence lanes, cards):
   * - `floor`: lies on the floor at height z, local x → world x, local y → world y (painted on the plinth);
   * - `board`: stands up facing the front, local x → world x, local y → down (−z), its top edge at height z;
   * - `side`: stands up along the y axis (local x → world y);
   * - `card`: stands up and always turns to face the viewer (best for charts and text that must stay readable).
   * Its group's transform is updated every frame, so it turns with the camera like a real surface.
   */
  function plane(s: { x: number; y: number; z?: number; kind?: 'floor' | 'board' | 'side' | 'card'; w?: number; h?: number; face?: 'turn' | 'full'; centred?: boolean; spec?: string }): Plane {
    const kind = s.kind ?? 'floor';
    const z = s.z ?? (kind === 'floor' ? 0.5 : 120);
    const pl: Plane = {
      g: mk('g', { class: 'pg-iso-plane' }, kind === 'floor' ? L.floor : L.obj),
      origin: [s.x, s.y, z],
      u: kind === 'side' ? [0, 1, 0] : [1, 0, 0],
      v: kind === 'floor' ? [0, 1, 0] : [0, 0, -1],
      alpha: 0,
      lift: 0,
      sorted: kind !== 'floor',
      card: kind === 'card',
      face: s.face ?? 'turn',
      centred: !!s.centred,
      w: s.w ?? 200,
      h: s.h ?? 100,
      depth: 0,
    };
    pl.g.style.opacity = '0';
    if (s.spec) {
      // a hover / focus tip for the whole plane (cards, boards)
      pl.g.dataset.spec = s.spec;
      pl.g.setAttribute('tabindex', '0');
      pl.g.setAttribute('role', 'img');
      pl.g.setAttribute('aria-label', s.spec);
      const on = () => d.showTip(pl.g);
      pl.g.addEventListener('mouseenter', on);
      pl.g.addEventListener('focus', on);
      pl.g.addEventListener('mouseleave', d.hideTip);
      pl.g.addEventListener('blur', d.hideTip);
    }
    planes.push(pl);
    return pl;
  }
  /** fade planes (or prisms' whole group) in or out on a timeline */
  const fade = (t: gsap.core.Timeline, when: number, on: boolean, ...items: { alpha: number }[]) => {
    items.forEach((it, i) => t.to(it, { alpha: on ? 1 : 0, duration: dur(0.45) }, when + i * 0.06));
    return t;
  };
  /** a plane's local point as a world point (to send packets onto card content, or pin notes and tags to it) */
  function planePt(pl: Plane, lx: number, ly: number): [number, number, number] {
    if (pl.card) pl.u = [Math.cos(cam.az), -Math.sin(cam.az), 0];
    const v = pl.card && pl.face === 'full' ? [0, 0, -1 / Math.max(0.2, Math.cos(cam.el))] : pl.v;
    const [ox, oy, oz] = pl.origin;
    const a = pl.centred ? lx - pl.w / 2 : lx;
    const b = pl.centred ? ly - pl.h / 2 : ly;
    return [ox + pl.u[0] * a + v[0] * b, oy + pl.u[1] * a + v[1] * b, oz + pl.lift + pl.u[2] * a + v[2] * b];
  }
  /** a plane's local point on the sheet now */
  const planeAt = (pl: Plane, lx: number, ly: number): Pt => at(...planePt(pl, lx, ly));
  function drawPlane(pl: Plane) {
    pl.g.style.opacity = String(pl.alpha);
    if (pl.alpha < 0.01) return;
    if (pl.card) pl.u = [Math.cos(cam.az), -Math.sin(cam.az), 0];
    const [ox, oy, oz] = pl.origin;
    const z = oz + pl.lift;
    const o = P(ox, oy, z);
    const a = P(ox + pl.u[0], oy + pl.u[1], z + pl.u[2]);
    const b = P(ox + pl.v[0], oy + pl.v[1], z + pl.v[2]);
    // the plane's local axes on the sheet; a full-facing card keeps its height (no tilt foreshortening)
    const ux = a[0] - o[0];
    const uy = a[1] - o[1];
    let vx = b[0] - o[0];
    let vy = b[1] - o[1];
    if (pl.card && pl.face === 'full') {
      vx = 0;
      vy = cam.zoom;
    }
    // centred: the plane's middle sits on its origin, so a card turns about its centre
    const ex = pl.centred ? o[0] - (ux * pl.w) / 2 - (vx * pl.h) / 2 : o[0];
    const ey = pl.centred ? o[1] - (uy * pl.w) / 2 - (vy * pl.h) / 2 : o[1];
    pl.g.setAttribute('transform', `matrix(${ux} ${uy} ${vx} ${vy} ${ex} ${ey})`);
    const k = pl.centred ? 0 : 0.5;
    const cx = ox + pl.u[0] * pl.w * k + pl.v[0] * pl.h * k;
    const cy = oy + pl.u[1] * pl.w * k + pl.v[1] * pl.h * k;
    const cz = z + pl.u[2] * pl.w * k + pl.v[2] * pl.h * k;
    pl.depth = P(cx, cy, cz)[2];
  }

  function tone(o: Prism, t: Tone) {
    if (t) o.g.dataset.tone = t;
    else delete o.g.dataset.tone;
  }

  const dur = (s: number) => (reduceMotion() ? 0.01 : s);
  /** parts rise out of the floor as a wireframe, then their faces fill in */
  function raise(t: gsap.core.Timeline, when: number, ...ps: Prism[]) {
    ps.forEach((o, i) => {
      const a = when + i * 0.08;
      t.to(o, { alpha: 1, duration: dur(0.25) }, a)
        .to(o, { h: o.H, duration: dur(0.8), ease: 'power3.out' }, a)
        .to(o, { fill: o.glass, duration: dur(0.6), ease: 'power1.out' }, a + dur(0.45));
    });
    return t;
  }
  /** parts sink back into the floor */
  function lower(t: gsap.core.Timeline, when: number, ...ps: Prism[]) {
    ps.forEach((o) => t.to(o, { fill: 0, h: 0, duration: dur(0.5), ease: 'power2.in' }, when).to(o, { alpha: 0, duration: dur(0.2) }, when + dur(0.4)));
    return t;
  }
  /** show or hide at once (reset, settle) */
  function set(on: boolean, ...ps: Prism[]) {
    ps.forEach((o) => {
      gsap.killTweensOf(o, 'alpha,h,fill');
      Object.assign(o, on ? { alpha: 1, h: o.H, fill: o.glass } : { alpha: 0, h: 0, fill: 0 });
    });
  }
  /** raise or lower now, on the clock (for try-it controls) */
  // pending raises / lowers are dropped first, so rapid presses always end in the last state asked for
  function toggle(on: boolean, ...ps: Prism[]) {
    const t = d.clock.timeline();
    ps.forEach((o) => gsap.killTweensOf(o, 'alpha,h,fill'));
    return on ? raise(t, 0, ...ps.filter((o) => o.alpha < 0.99 || o.h < o.H - 0.5 || o.fill < o.glass - 0.01)) : lower(t, 0, ...ps.filter((o) => o.alpha > 0.01));
  }
  /** change a part's label (and sub-line) after it is made; creates them if the part had none */
  function setLabel(o: Prism, label: string, sub?: string) {
    if (!o.lt) o.lt = mk('text', { class: 'pg-lbl', 'text-anchor': 'middle' }, o.lg ?? o.g);
    o.lt.textContent = label;
    if (sub !== undefined) {
      if (!o.ls) o.ls = mk('text', { class: 'pg-lbl-s', 'text-anchor': 'middle' }, o.lg ?? o.g);
      o.ls.textContent = sub;
    }
  }

  /* ---------- traces and beams ---------- */
  /** a right-angled run along the floor (drawn on with `drawTrace`); `tube` wraps it in glass */
  function trace(points: XY[], o: { dashed?: boolean; color?: Color; width?: number } = {}) {
    const tr: Trace = {
      pts: points,
      draw: 0,
      tube: 0,
      dashed: !!o.dashed,
      tubeEl: mk('path', { class: 'pg-iso-tube' }, L.trace),
      hiEl: mk('path', { class: 'pg-iso-tube-hi' }, L.trace),
      el: mk('path', { class: 'pg-iso-trace', pathLength: 1 }, L.trace),
    };
    // a dashed trace can't draw itself on with the dash array, so it fades in instead
    if (o.dashed) tr.el.style.strokeDasharray = '0.012 0.01';
    if (o.color) tr.el.style.stroke = `var(--${o.color})`;
    if (o.width) tr.el.style.strokeWidth = String(o.width);
    traces.push(tr);
    return tr;
  }
  const drawTrace = (t: gsap.core.Timeline, when: number, on: boolean, ...trs: Trace[]) => {
    trs.forEach((tr, i) => t.to(tr, { draw: on ? 1 : 0, duration: dur(0.9), ease: 'power2.inOut' }, when + i * 0.1));
    return t;
  };
  const tube = (t: gsap.core.Timeline, when: number, on: boolean, ...trs: Trace[]) => {
    trs.forEach((tr) => t.to(tr, { tube: on ? 1 : 0, duration: dur(0.5) }, when));
    return t;
  };
  /** a dashed beam of light between two moving points (config falling from a control plane, a replication link …) */
  function beam(from: () => [number, number, number], to: () => [number, number, number], color: Color = 'amber') {
    const b: Beam = { from, to, on: 0, el: mk('line', { class: 'pg-iso-beam' }, L.fx) };
    b.el.style.stroke = `var(--${color})`;
    beams.push(b);
    return b;
  }
  /** restyle a beam after it is made: colour, dash ('solid' for a held link) and width */
  function beamStyle(b: Beam, s: { color?: Color | 'pen'; dash?: 'solid' | 'dashed'; width?: number }) {
    if (s.color) b.el.style.stroke = s.color === 'pen' ? 'var(--pen-2)' : `var(--${s.color})`;
    if (s.dash) {
      b.el.style.strokeDasharray = s.dash === 'solid' ? 'none' : '';
      b.el.style.animation = s.dash === 'solid' ? 'none' : '';
    }
    if (s.width) b.el.style.strokeWidth = String(s.width);
  }
  const beamOn = (t: gsap.core.Timeline, when: number, on: boolean, ...bs: Beam[]) => {
    bs.forEach((b) => t.to(b, { on: on ? 1 : 0, duration: dur(0.4) }, when));
    return t;
  };

  /* ---------- camera ---------- */
  let orbited = false;
  const notesBack = () => {
    orbited = false;
    gsap.to(d.notes, { opacity: 1, duration: 0.25 });
  };
  /** move the camera to a chapter's pose */
  function pose(t: gsap.core.Timeline, when: number, p: Pose, seconds = 1.3) {
    t.add(() => {
      Object.assign(pose0, full(p));
      notesBack();
    }, when);
    t.to(cam, { ...full(p), duration: dur(seconds), ease: 'power3.inOut' }, when);
    return t;
  }
  /** start from the flat plan and fold up into the model */
  function fold(t: gsap.core.Timeline, when: number, p: Pose, seconds = 2.4) {
    t.set(cam, { ...full(PLAN), fx: p.fx, fy: p.fy, cx: full(p).cx, cy: full(p).cy }, when);
    return pose(t, when, p, seconds);
  }

  /* ---------- packets ---------- */
  /** a hop onto the roof of a part */
  const roof = (o: Prism, dz = 5): Way => [o.x, o.y, o.z0 + o.H + dz, 1];
  /** glide along a trace, a little above the floor */
  const run = (tr: Trace, reverse = false): Way[] => (reverse ? [...tr.pts].reverse() : tr.pts).map(([x, y]) => [x, y, 7, 0]);
  function send(route: Way[], color: Color, o: { speed?: number; size?: number; onHit?: (i: number) => void; onDone?: () => void } = {}) {
    const segs: Packet['segs'] = [];
    let tot = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1];
      const b = route[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      segs.push({ a, b, len, at: tot, hop: b[3] ? Math.min(46, len * 0.4) : 0 });
      tot += len;
    }
    const p = {
      segs,
      tot,
      t: 0,
      hit: 0,
      el: mk('circle', { r: o.size ?? 4.6, class: 'pg-iso-pk', fill: `var(--${color})`, filter: `url(#${id}-glow)` }, L.fx),
      sh: mk('ellipse', { rx: 7, ry: 3, class: 'pg-iso-pk-sh' }, L.shadow),
    } as Packet;
    p.tw = d.clock.to(p, {
      t: 1,
      duration: tot / (o.speed ?? 430),
      ease: 'none',
      onUpdate() {
        while (p.hit < segs.length && p.t * tot >= segs[p.hit].at + segs[p.hit].len - 0.01) {
          p.hit++; // not inside onHit?.(…): an optional call skips its arguments when there is no callback
          o.onHit?.(p.hit);
        }
      },
      onComplete() {
        drop(p);
        o.onDone?.();
      },
    });
    packets.add(p);
    return p;
  }
  function drop(p: Packet) {
    p.tw?.kill(); // a very short hop can complete while its tween is still being created
    p.el.remove();
    p.sh.remove();
    packets.delete(p);
  }
  function where(p: Packet): [number, number, number] {
    const dd = p.t * p.tot;
    let s = p.segs[p.segs.length - 1];
    for (const q of p.segs)
      if (dd <= q.at + q.len) {
        s = q;
        break;
      }
    const f = Math.min(1, Math.max(0, (dd - s.at) / s.len));
    return [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f, s.a[2] + (s.b[2] - s.a[2]) * f + s.hop * Math.sin(Math.PI * f)];
  }
  /** sparks at a 3D point */
  const burst = (x: number, y: number, z: number, color: Color, n = 14) => {
    const q = at(x, y, z);
    d.burst(q.x, q.y, color, n);
  };

  /* ---------- tags (small labels pinned to a 3D point) ---------- */
  function tag(x: number, y: number, z: number, text: string, color?: Color) {
    const tg = mk('g', { class: 'pg-iso-tag' }, L.fx);
    if (color) tg.style.setProperty('--tone', `var(--${color})`);
    const o: Tag = { x, y, z, g: tg, r: mk('rect', { rx: 9, height: 18 }, tg), t: mk('text', {}, tg), w: 0 };
    o.t.textContent = text;
    tags.add(o);
    place(o); // placed now, not at the next rendered frame (none run while the sheet is off screen)
    d.clock.fromTo(tg, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 });
    return o;
  }
  /** change a tag's text (it re-measures) */
  function retag(o: Tag, text: string) {
    o.t.textContent = text;
    o.w = 0;
    place(o);
  }
  function untag(o: Tag) {
    tags.delete(o);
    o.g.remove();
  }
  /** gentle bobbing for floating parts (call from a chapter's `ambient`) */
  const float = (o: Prism, amp = 10, seconds = 2.6) => {
    if (!reduceMotion()) d.clock.to(o, { lift: amp, duration: seconds, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  };

  /* ---------- orbit: drag to turn the model; the notes fade (they are pinned to the sheet, not the model) ---------- */
  let drag: { x: number; y: number; az: number; el: number; moved: boolean } | null = null;
  const phone = window.matchMedia('(max-width: 640px)');
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || (e.pointerType === 'touch' && phone.matches)) return; // on phones a touch drag pans the sheet
    drag = { x: e.clientX, y: e.clientY, az: cam.az, el: cam.el, moved: false };
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      drag.moved = true;
      gsap.killTweensOf(cam);
      d.svg.setPointerCapture(e.pointerId);
      d.svg.classList.add('pg-orbiting');
      if (beforeTop !== null) setTop(null); // turning by hand leaves the top view
      if (!orbited) gsap.to(d.notes, { opacity: 0.12, duration: 0.2 });
      orbited = true;
    }
    cam.az = drag.az + dx * 0.006;
    // from nearly side-on (0.12) to straight down (the plan); turning (az) has no limit, so it goes all the way round
    cam.el = Math.min(Math.PI / 2, Math.max(0.12, drag.el + dy * 0.004));
  };
  const onUp = () => {
    drag = null;
    d.svg.classList.remove('pg-orbiting');
  };
  const onDbl = () => {
    gsap.to(cam, { ...pose0, duration: dur(0.9), ease: 'power3.inOut' });
    notesBack();
  };
  // the corner buttons (components/ViewControls): "top" toggles looking straight down (a second press goes back to the
  // tilt it had), "reset" is the double-click. `pg-top` tells the button whether the top view is on.
  let beforeTop: number | null = null;
  const setTop = (el: number | null) => {
    beforeTop = el;
    d.svg.dispatchEvent(new CustomEvent('pg-top', { detail: el !== null }));
  };
  const onView = (e: Event) => {
    gsap.killTweensOf(cam);
    if ((e as CustomEvent).detail === 'reset') {
      if (beforeTop !== null) setTop(null);
      return onDbl();
    }
    const back = beforeTop;
    setTop(back === null ? cam.el : null);
    gsap.to(cam, { el: back ?? Math.PI / 2, duration: dur(0.9), ease: 'power3.inOut' });
    if (!orbited) gsap.to(d.notes, { opacity: 0.12, duration: 0.2 });
    orbited = true;
  };
  d.svg.addEventListener('pg-view', onView);
  d.svg.addEventListener('pointerdown', onDown);
  d.svg.addEventListener('pointermove', onMove);
  d.svg.addEventListener('pointerup', onUp);
  d.svg.addEventListener('pointercancel', onUp);
  d.svg.addEventListener('dblclick', onDbl);
  d.svg.classList.add('pg-orbit');

  /* ---------- drawing ---------- */
  const seg = (p: number[], q: number[]) => `M${p[0].toFixed(1)},${p[1].toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
  const dot = (p: number[]) => `M${p[0].toFixed(1)},${p[1].toFixed(1)}h.01`;
  /** detail on a block's visible faces: rack slots and status lights (server, db), disk rings (db cylinder),
   *  message dividers (queue). Faded in with the faces. */
  function dressBlock(o: Prism, b: XY[], shown: number[], z0: number, z1: number, s: number, c: number) {
    const dr = o.dress;
    if (!dr) return;
    const zs = z1 - z0;
    let d1 = '';
    let d2 = '';
    if (zs > 4 && b.length >= 10) {
      // a cylinder. db: two rings round its visible front and one light near the top (a disk stack);
      // server: short slot arcs across its front with a light per slot (a round rack, so it doesn't read as a store)
      let best = 0;
      o.base.forEach(([bx, by], i) => {
        if (bx * s + by * c > o.base[best][0] * s + o.base[best][1] * c) best = i;
      });
      const rack = o.look === 'server';
      const n = rack ? Math.min(5, Math.max(2, Math.round(zs / 9))) : 3;
      for (let k = 1; k < n; k++) {
        const z = z0 + (zs * k) / n;
        let pen = false;
        for (let i = 0; i <= b.length; i++) {
          const [bx, by] = o.base[i % b.length];
          const p = P(b[i % b.length][0], b[i % b.length][1], z);
          if (bx * s + by * c > (rack ? 0.45 : -0.2) * Math.hypot(bx, by)) {
            d1 += `${pen ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
            pen = true;
          } else pen = false;
        }
      }
      if (rack) for (let k = 0; k < n; k++) d2 += dot(P(b[best][0], b[best][1], z0 + (zs * (k + 0.5)) / n));
      else d2 = dot(P(b[best][0], b[best][1], z0 + zs * 0.83));
    } else if (zs > 4) {
      // a block or a hexagon: detail on each visible face
      for (const i of shown) {
        const a = b[i];
        const q = b[(i + 1) % b.length];
        const at = (t: number, z: number) => P(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t, z);
        if (o.look === 'queue') {
          // a tube of messages: dividers across each face
          const m = Math.min(8, Math.max(2, Math.round(Math.hypot(q[0] - a[0], q[1] - a[1]) / 14)));
          for (let j = 1; j < m; j++) d1 += seg(at(j / m, z0 + zs * 0.12), at(j / m, z1 - zs * 0.12));
        } else {
          // a rack: one slot per ~9 units of height, a light at the left of each slot
          const n = Math.min(5, Math.max(2, Math.round(zs / 9)));
          for (let k = 1; k < n; k++) d1 += seg(at(0.08, z0 + (zs * k) / n), at(0.92, z0 + (zs * k) / n));
          for (let k = 0; k < n; k++) d2 += dot(at(0.15, z0 + (zs * (k + 0.5)) / n));
        }
      }
    }
    dr.setAttribute('d', d1);
    dr.style.opacity = String(o.fill);
    if (o.led) {
      o.led.setAttribute('d', d2);
      o.led.style.opacity = String(o.fill);
    }
  }
  function drawPrism(o: Prism) {
    o.g.style.opacity = String(o.alpha);
    if (o.lg) o.lg.style.opacity = String(o.alpha);
    if (o.shade) o.shade.style.opacity = '0';
    if (o.alpha < 0.01) return;
    o.g.style.setProperty('--fo', String(o.fill));
    let z0 = o.z0 + o.lift + o.hover;
    let z1 = z0 + Math.max(o.h, 0.01);
    // a part standing on the floor that sinks is clipped at the plinth, not drawn through it
    if (o.z0 === 0 && z0 < 0) {
      z0 = 0;
      z1 = Math.max(z1, 0.01);
    }
    const b = o.base.map(([bx, by]) => [o.x + bx, o.y + by] as XY);
    const c = Math.cos(cam.az);
    const s = Math.sin(cam.az);
    const shown: number[] = [];
    for (let i = 0; i < b.length && !o.fig; i++) {
      const a = b[i];
      const q = b[(i + 1) % b.length];
      const nx = q[1] - a[1];
      const ny = -(q[0] - a[0]);
      const el = o.sides[i];
      // only faces turned towards the viewer are drawn; light comes from the left
      if (!(nx * s + ny * c > 0.001 && z1 - z0 > 0.5)) {
        el.style.display = 'none';
        continue;
      }
      shown.push(i);
      el.style.display = '';
      el.setAttribute('class', `pg-iso-f ${nx * c - ny * s < 0 ? 'l' : 'r'}`);
      el.setAttribute('points', pts([P(a[0], a[1], z0), P(q[0], q[1], z0), P(q[0], q[1], z1), P(a[0], a[1], z1)]));
    }
    let top = b.map(([x, y]) => P(x, y, z1));
    o.top.setAttribute('points', pts(top));
    if (o.fig) {
      // an upright figure, as tall as the block plus half its footprint, growing with h; it always faces the viewer
      const ext = Math.max(...o.base.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1])))) * 2;
      const fw = FIGS[o.look as Fig].w;
      // labelled figures stay readable (≥ 46 px); unlabelled ones (a crowd's heads) keep their part's own size
      const sc = Math.min(Math.max((o.H + ext * 0.6) * cam.zoom, o.lt ? 46 : 26), 84, ((ext * cam.zoom * 1.7) / fw) * 100) / 100;
      const grow = Math.min(1, Math.max(0, o.h / (o.H || 1)));
      const [fx, fy] = P(o.x, o.y, z0);
      o.fig.setAttribute('transform', `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${sc.toFixed(3)} ${(sc * grow).toFixed(3)})`);
      top = [[fx - (fw * sc) / 2, fy - 100 * sc * grow, 0], [fx + (fw * sc) / 2, fy - 100 * sc * grow, 0]];
    } else if (o.dress) dressBlock(o, b, shown, z0, z1, s, c);
    // top: labels sit above the highest point of the roof, so they never cut its back edge;
    // front / below: under the lowest point of the base, clear of the part behind;
    // side: to the right of the part, level with its middle (rows of parts along a diagonal)
    let lx = P(o.x, o.y, z1)[0] + o.labelDx;
    let ly = Math.min(...top.map((q) => q[1])) - 8;
    if (o.labelAt === 'side') {
      const right = Math.max(...b.map(([x, y]) => P(x, y, z0)[0]), ...top.map((q) => q[0]));
      lx = right + 8 + o.labelDx;
      ly = P(o.x, o.y, (z0 + z1) / 2)[1] + 4 + (o.ls ? 6 : 0);
    } else if (o.labelAt !== 'top') {
      // hang it from the middle of the front edge (between the two lowest corners), not the lowest corner, so a wide
      // slab turned by the camera doesn't push its label down onto the row in front
      const ys = b.map(([x, y]) => P(x, y, z0)[1]).sort((a, c) => c - a);
      const foot = (ys[0] + (ys[1] ?? ys[0])) / 2;
      ly = foot + (o.labelAt === 'front' ? 14 : 26) + (o.ls ? 13 : 0);
    }
    const anchor = o.labelAt === 'side' ? 'start' : 'middle';
    labelAt.set(o, [lx, ly, anchor]);
    if (o.lt) {
      o.lt.setAttribute('text-anchor', anchor);
      o.lt.setAttribute('x', String(lx));
      o.lt.setAttribute('y', String(ly - (o.ls ? 13 : 0)));
    }
    if (o.ls) {
      o.ls.setAttribute('text-anchor', anchor);
      o.ls.setAttribute('x', String(lx));
      o.ls.setAttribute('y', String(ly));
    }
    if (o.shade) {
      const k = o.z0 > 0.5 ? 0.92 : 1.08; // floating parts cast a smaller, fainter shadow
      o.shade.setAttribute('points', pts(o.base.map(([bx, by]) => P(o.x + bx * k + 10, o.y + by * k + 12, 0))));
      o.shade.style.opacity = String(o.alpha * Math.min(1, o.h / (o.H || 1)) * (o.z0 > 0.5 ? 0.35 : 0.45));
    }
    // a figure stands on whatever is under it, so it sorts by its top, not its middle
    o.depth = P(o.x, o.y, o.fig ? z1 : (z0 + z1) / 2)[2] + o.depthBias - (o.ground ? 1e6 : 0);
  }

  // where this frame put each part's label: x, the sub-line's (or only line's) baseline, text-anchor (kept off the
  // exported Prism type, which scenes spread into tweens)
  const labelAt = new WeakMap<Prism, [number, number, 'start' | 'middle']>();
  // label widths by class and text, measured once (measuring forces layout; 0 = not laid out yet, try again)
  const widths = new Map<string, number>();
  const widthOf = (e?: SVGTextElement) => {
    const s = e?.textContent;
    if (!e || !s) return 0;
    const key = `${e.getAttribute('class')}|${s}`;
    let w = widths.get(key);
    if (w === undefined) {
      w = e.getComputedTextLength();
      if (w) widths.set(key, w);
    }
    return w;
  };
  /** labels that would land on an earlier part's label step clear of it: front / below labels move down, top / side
   *  labels move up. A label with room keeps the spot its part gives it, so scenes place parts, not their labels. */
  function declutter() {
    const placed: [number, number, number, number][] = [];
    for (const o of objs) {
      const at = labelAt.get(o);
      if (!at || o.alpha < 0.3 || !(o.lt?.textContent || o.ls?.textContent)) continue;
      const [x, y, anchor] = at;
      const w = Math.max(widthOf(o.lt), widthOf(o.ls));
      const x0 = anchor === 'start' ? x : x - w / 2;
      const top = y - (o.lt && o.ls ? 13 : 0) - 10;
      const bot = y + 3;
      const down = o.labelAt === 'front' || o.labelAt === 'below';
      let dy = 0;
      for (let n = 0; n < 6; n++) {
        const hit = placed.find(([a, b, t, u]) => a < x0 + w + 4 && x0 - 4 < b && t < bot + dy + 1 && top + dy - 1 < u);
        if (!hit) break;
        dy = down ? hit[3] - top + 2 : hit[2] - bot - 2;
      }
      placed.push([x0, x0 + w, top + dy, bot + dy]);
      if (!dy) continue;
      o.lt?.setAttribute('y', String(y + dy - (o.ls ? 13 : 0)));
      o.ls?.setAttribute('y', String(y + dy));
    }
  }

  let lastOrder = '';
  function render() {
    for (const f of floors) {
      drawPrism(f.p);
      const x0 = f.p.x - f.w / 2;
      const y0 = f.p.y - f.d / 2;
      let dd = '';
      for (let x = x0 + f.step; x < x0 + f.w; x += f.step) dd += seg(P(x, y0, 0), P(x, y0 + f.d, 0));
      for (let y = y0 + f.step; y < y0 + f.d; y += f.step) dd += seg(P(x0, y, 0), P(x0 + f.w, y, 0));
      f.grid.setAttribute('d', dd);
      f.grid.style.opacity = String(f.p.alpha * f.p.fill);
      if (f.lbl) {
        // the caption runs along below the plinth's lowest corner, so its front edge never strikes through the text
        const q = P(x0, y0 + f.d, -f.p.H);
        const low = Math.max(...[[x0, y0], [x0 + f.w, y0], [x0 + f.w, y0 + f.d], [x0, y0 + f.d]].map(([x, y]) => P(x, y, -f.p.H)[1]));
        f.lbl.setAttribute('x', String(q[0]));
        f.lbl.setAttribute('y', String(low + 16));
        f.lbl.style.opacity = String(f.p.alpha);
      }
    }
    for (const tr of traces) {
      tr.el.setAttribute('d', pathOf(tr.pts, 0.5));
      if (tr.dashed) tr.el.style.opacity = String(tr.draw);
      else {
        tr.el.style.strokeDashoffset = String(1 - tr.draw);
        tr.el.style.opacity = tr.draw > 0 ? '1' : '0';
      }
      const tubeOn = String(tr.tube * tr.draw);
      tr.tubeEl.setAttribute('d', pathOf(tr.pts, 6));
      tr.tubeEl.style.opacity = tubeOn;
      tr.hiEl.setAttribute('d', pathOf(tr.pts, 11));
      tr.hiEl.style.opacity = tubeOn;
    }
    for (const o of objs) drawPrism(o);
    declutter();
    for (const pl of planes) drawPlane(pl);
    const items: { g: SVGGElement; depth: number; alpha: number }[] = [...objs, ...planes.filter((pl) => pl.sorted)];
    const order = items.filter((o) => o.alpha > 0.01).sort((a, b) => a.depth - b.depth);
    const key = order.map((o) => items.indexOf(o)).join();
    if (key !== lastOrder) {
      order.forEach((o) => L.obj.appendChild(o.g));
      lastOrder = key;
    }
    for (const b of beams) {
      const a = P(...b.from());
      const e = P(...b.to());
      b.el.setAttribute('x1', String(a[0]));
      b.el.setAttribute('y1', String(a[1]));
      b.el.setAttribute('x2', String(e[0]));
      b.el.setAttribute('y2', String(e[1]));
      b.el.style.opacity = String(b.on * 0.8);
    }
    for (const p of packets) {
      const [x, y, z] = where(p);
      const s = P(x, y, z);
      const h = P(x, y, 0);
      p.el.setAttribute('cx', String(s[0]));
      p.el.setAttribute('cy', String(s[1]));
      p.sh.setAttribute('cx', String(h[0]));
      p.sh.setAttribute('cy', String(h[1]));
      p.sh.style.opacity = String(Math.max(0.15, 0.8 - z / 120));
    }
    tags.forEach(place);
  }
  function place(o: Tag) {
    if (!o.w) o.w = o.t.getComputedTextLength() + 16;
    const [x, y] = P(o.x, o.y, o.z);
    o.r.setAttribute('x', String(x - o.w / 2));
    o.r.setAttribute('y', String(y - 13));
    o.r.setAttribute('width', String(o.w));
    o.t.setAttribute('x', String(x - o.w / 2 + 8));
    o.t.setAttribute('y', String(y));
  }

  /** remove live motion (packets, tags); the stage calls this at every chapter change */
  function clear() {
    [...packets].forEach(drop);
    [...tags].forEach(untag);
  }
  /** back to an empty sheet, camera at home (call from the scene's `reset`) */
  function reset() {
    clear();
    [...floors.map((f) => f.p), ...objs].forEach((o) => {
      gsap.killTweensOf(o);
      Object.assign(o, { alpha: 0, h: 0, fill: 0, lift: 0, hover: 0 });
    });
    traces.forEach((tr) => Object.assign(tr, { draw: 0, tube: 0 }));
    beams.forEach((b) => (b.on = 0));
    planes.forEach((pl) => {
      gsap.killTweensOf(pl);
      Object.assign(pl, { alpha: 0, lift: 0 });
    });
    gsap.killTweensOf(cam);
    Object.assign(cam, full(home));
    Object.assign(pose0, full(home));
    if (beforeTop !== null) setTop(null);
    notesBack();
  }
  function dispose() {
    clear();
    d.svg.removeEventListener('pointerdown', onDown);
    d.svg.removeEventListener('pointermove', onMove);
    d.svg.removeEventListener('pointerup', onUp);
    d.svg.removeEventListener('pointercancel', onUp);
    d.svg.removeEventListener('dblclick', onDbl);
    d.svg.removeEventListener('pg-view', onView);
    d.svg.classList.remove('pg-orbit', 'pg-orbiting');
    gsap.killTweensOf([cam, d.notes, ...objs, ...planes, ...floors.map((f) => f.p), ...traces, ...beams]);
  }

  return { cam, P, at, atPose, planePt, planeAt, setLabel, beamStyle, retag, prism, box, floor, plane, fade, tone, raise, lower, set, toggle, trace, drawTrace, tube, beam, beamOn, pose, fold, roof, run, send, burst, tag, untag, float, render, clear, reset, dispose };
}

export type Iso = ReturnType<typeof createIso>;
