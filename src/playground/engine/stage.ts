// Mounts a topic script onto the Playground markup and runs the chapter machine: scrubber, caption, try-it panel,
// play / pause / replay / next, keyboard (← → Space R), hover spec notes, and the canvas frame loop.
import { gsap } from 'gsap';
import { createClock, DEFAULTS } from './clock';
import { createControls, hint } from './controls';
import { createFx } from './fx';
import { createIso, type Pose } from './iso';
import { createPen, hide, reduceMotion } from './pen';
import { createRuler, type RulerSpec } from './ruler';
import { drawSheet, H, mk, W } from './svg';
import type { Color, TopicScript } from './types';

const FX = { trail: 24, glow: 12, alpha: 0.5, width: 2.8 };
const pad = (n: number) => String(n).padStart(2, '0');

/** `start`: the chapter to open on (0-based, clamped), e.g. from a `&ch=` deep link */
export function mountPlayground(root: HTMLElement, script: TopicScript, start = 0) {
  const $ = <E extends Element>(s: string) => root.querySelector<E>(s)!;
  const svg = $<SVGSVGElement>('.pg-dwg');
  const canvas = $<HTMLCanvasElement>('.pg-fx');
  const sheet = $<HTMLElement>('.pg-sheet');
  const cap = { num: $<HTMLElement>('.pg-num'), kind: $<HTMLElement>('.pg-kind'), title: $<HTMLElement>('.pg-title'), body: $<HTMLElement>('.pg-body') };
  const tryEl = $<HTMLElement>('.pg-try');
  const track = $<HTMLElement>('.pg-marks');
  const fill = $<HTMLElement>('.pg-fill');
  const playBtn = $<HTMLButtonElement>('.pg-play');
  const replayBtn = $<HTMLButtonElement>('.pg-replay');
  const nextBtn = $<HTMLButtonElement>('.pg-next');
  const nextLbl = $<HTMLElement>('.pg-next-lbl');

  const kit = createKit(root, svg, canvas, script);
  const { clock, fx, nib, notes, sheetNo, tip } = kit;
  const scene = script.setup(kit);
  const CH = scene.chapters;
  if (CH.length !== script.marks.length) throw new Error(`playground: ${CH.length} chapters but ${script.marks.length} marks`);
  const markOf = (i: number) => script.marks[i];

  /* ---------- chapter machine ---------- */
  let cur = 0;
  let paused = false;
  track.style.setProperty('--n', String(Math.max(1, CH.length - 1)));
  const marks = CH.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pg-mark';
    b.style.left = `${CH.length > 1 ? (i / (CH.length - 1)) * 100 : 50}%`;
    b.setAttribute('aria-label', `Chapter ${i + 1}: ${markOf(i)}`);
    b.title = markOf(i);
    const s = document.createElement('span');
    s.textContent = `${pad(i + 1)} ${markOf(i)}`;
    b.append(s);
    b.addEventListener('click', () => goTo(i));
    track.append(b);
    return b;
  });

  const clearMotion = () => {
    clock.clear();
    fx.clear();
    kit.isos.forEach((m) => m.clear());
    nib.on = false;
    notes.replaceChildren();
  };

  function setPaused(p: boolean) {
    paused = p;
    clock.pause(p);
    root.classList.toggle('pg-paused', p);
    playBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
  }

  function goTo(i: number) {
    i = Math.max(0, Math.min(CH.length - 1, i));
    if (paused) setPaused(false);
    clearMotion();
    scene.reset();
    // earlier chapters leave the drawing as they ended: build them finished, keep what they drew, drop the motion
    for (let k = 0; k < i; k++) {
      CH[k].enter?.();
      const t = gsap.timeline({ paused: true, defaults: DEFAULTS });
      CH[k].build(t);
      t.progress(1).kill();
    }
    clearMotion();
    scene.settle?.(i);
    cur = i;
    const c = CH[i];
    kit.readout();
    c.enter?.();
    const tl = clock.timeline({ onUpdate: () => void (fill.style.width = `${((cur + tl.progress()) / CH.length) * 100}%`) });
    c.build(tl);
    tl.add(() => c.ambient?.(), '+=0.3');
    kit.build.tl = tl;

    cap.num.textContent = pad(i + 1);
    cap.kind.textContent = `Chapter ${i + 1} of ${CH.length}`;
    cap.title.textContent = c.title;
    cap.body.innerHTML = c.body;
    if (!reduceMotion()) {
      gsap.fromTo([cap.num, cap.title, cap.body], { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power3.out', overwrite: true });
    }
    tryEl.innerHTML = c.try ? c.try() : hint('Watch first. The next chapters hand you the controls.');
    c.onTry?.();
    sheetNo.textContent = `${i + 1} / ${CH.length}`;
    marks.forEach((m, k) => {
      m.classList.toggle('cur', k === i);
      m.classList.toggle('done', k < i);
      if (k === i) m.setAttribute('aria-current', 'step');
      else m.removeAttribute('aria-current');
    });
    const last = i === CH.length - 1;
    root.classList.toggle('pg-last', last);
    nextLbl.textContent = last ? (CH.length > 1 ? 'From the top' : 'Replay') : `Next: ${markOf(i + 1)}`;
  }

  const onPlay = () => setPaused(!paused);
  const onReplay = () => goTo(cur);
  const onNext = () => goTo(cur < CH.length - 1 ? cur + 1 : 0);
  playBtn.addEventListener('click', onPlay);
  replayBtn.addEventListener('click', onReplay);
  nextBtn.addEventListener('click', onNext);

  // keys act only while the sheet is on screen and focus is on the page or inside the playground, so they never
  // steal typing, a focused button's Space, or another widget's arrows
  let inView = true;
  const io = new IntersectionObserver(([e]) => (inView = e.isIntersecting));
  io.observe(sheet);
  const onKey = (e: KeyboardEvent) => {
    if (!inView || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (!(t instanceof HTMLElement) || (t !== document.body && !root.contains(t))) return;
    if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowRight') goTo(cur + 1);
    else if (e.key === 'ArrowLeft') goTo(cur - 1);
    else if (e.key === 'r' || e.key === 'R') goTo(cur);
    else if (e.key === ' ' && !t.closest('button')) {
      e.preventDefault();
      setPaused(!paused);
    }
  };
  window.addEventListener('keydown', onKey);

  // the app switches theme by changing data-theme on <html> (or follows the OS): re-read the canvas colours
  const mo = new MutationObserver(fx.readColors);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
  const scheme = window.matchMedia('(prefers-color-scheme: light)');
  scheme.addEventListener('change', fx.readColors);
  const ro = new ResizeObserver(fx.fit);
  ro.observe(sheet);
  fx.fit();

  let last = performance.now();
  let laid = 0;
  let raf = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) scene.tick?.(dt);
    // off screen the 3D layout still runs a few times a second: labels settle over several passes, so a single pass
    // on return is not enough (tested: phone layouts break without this)
    if (inView || now - laid > 250) {
      laid = now;
      kit.isos.forEach((m) => m.render()); // also while paused: the learner can still orbit
    }
    if (inView) {
      fx.draw(dt, paused);
      scene.draw?.(fx.ctx, now, dt);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  goTo(start);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey);
    playBtn.removeEventListener('click', onPlay);
    replayBtn.removeEventListener('click', onReplay);
    nextBtn.removeEventListener('click', onNext);
    io.disconnect();
    mo.disconnect();
    ro.disconnect();
    scheme.removeEventListener('change', fx.readColors);
    clock.kill();
    fx.dispose();
    kit.isos.forEach((m) => m.dispose());
    kit.readout();
    gsap.killTweensOf([tip, cap.num, cap.title, cap.body]);
    svg.replaceChildren();
    marks.forEach((m) => m.remove());
    tryEl.replaceChildren();
    root.classList.remove('pg-paused', 'pg-last');
  };
}


/** The toolkit a topic script draws with; also holds the pieces the chapter machine drives. */
function createKit(root: HTMLElement, svg: SVGSVGElement, canvas: HTMLCanvasElement, script: TopicScript) {
  svg.replaceChildren();
  svg.setAttribute('aria-label', script.label);
  const defs = mk('defs', {}, svg);
  const grid = mk('g', {}, svg);
  const base = mk('g', {}, svg); // the script's own background layers, in the order it asks for them
  const parts = mk('g', {}, svg);
  const notes = mk('g', {}, svg);
  const hud = mk('g', {}, svg);
  const tipLayer = mk('g', {}, svg);
  const sheetNo = drawSheet(grid, script.titleBlock);

  const clock = createClock();
  const nib = { x: 0, y: 0, on: false };
  const pen = createPen(clock, nib, notes);
  const fx = createFx(root, canvas, clock, nib, { ...FX, ...script.fx });
  const ui = createControls(root);
  const build = { tl: null as gsap.core.Timeline | null };
  const runs = new Map<string, gsap.core.Timeline>();

  // hover or focus a part: its spec appears as a pencil note above it
  const tip = mk('g', {}, tipLayer);
  gsap.set(tip, { autoAlpha: 0 });
  const tipBg = mk('rect', { rx: 4, height: 24, fill: 'var(--paper)', stroke: 'var(--pen-2)' }, tip);
  const tipTx = mk('text', { class: 'pg-note' }, tip);
  // the part's box in sheet units, from its on-screen box: right for parts inside a turned 3D plane too
  // (getBBox would give the plane's own local units)
  const sheetBox = (g: SVGGraphicsElement) => {
    const r = g.getBoundingClientRect();
    const m = svg.getScreenCTM();
    if (!m || !r.width) return g.getBBox();
    const inv = m.inverse();
    const a = new DOMPoint(r.left, r.top).matrixTransform(inv);
    const b = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
    return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
  };
  const showTip = (g: SVGGElement) => {
    const b = sheetBox(g);
    tipTx.textContent = g.dataset.spec ?? '';
    const tw = tipTx.getComputedTextLength();
    const x = Math.min(W - tw - 40, Math.max(30, b.x + b.width / 2 - tw / 2));
    const y = Math.max(40, b.y - 16);
    tipTx.setAttribute('x', String(x + 10));
    tipTx.setAttribute('y', String(y));
    tipBg.setAttribute('x', String(x));
    tipBg.setAttribute('y', String(y - 16));
    tipBg.setAttribute('width', String(tw + 20));
    gsap.to(tip, { autoAlpha: 1, duration: 0.15, overwrite: true });
  };
  const hideTip = () => gsap.to(tip, { autoAlpha: 0, duration: 0.15, overwrite: true });

  // the readout: a key, a big value and a small line in the drawing's top-left corner; on phones (where the sheet
  // pans) the same text shows in a strip above the drawing instead, so it is always in view
  const ro = mk('g', { class: 'pg-ro' }, hud);
  const roK = mk('text', { class: 'pg-ro-k', x: 40, y: 52 }, ro);
  const roV = mk('text', { class: 'pg-ro-v', x: 40, y: 80 }, ro);
  const roS = mk('text', { class: 'pg-ro-k', x: 40, y: 100 }, ro);
  const strip = root.querySelector<HTMLElement>('.pg-readout');
  const isos: ReturnType<typeof createIso>[] = [];

  return {
    W,
    H,
    mk,
    svg,
    defs,
    hud,
    /** a new background layer under the parts (rings, pipes …) */
    layer: () => mk('g', {}, base),
    clock,
    ...pen,
    hide,
    reduce: reduceMotion,
    fx,
    fly: fx.fly,
    burst: fx.burst,
    ui,
    ruler: (spec: RulerSpec) => createRuler(clock, hud, spec),
    /** a 3D model on this sheet (see engine/iso.ts); `home` is the camera pose a reset returns to */
    iso(home: Pose) {
      const m = createIso({ layer: mk('g', {}, base), svg, defs, notes, clock, burst: fx.burst, showTip, hideTip }, home);
      isos.push(m);
      return m;
    },
    isos,
    /** set the readout (all empty clears it; the stage clears it at every chapter change) */
    readout(key = '', value = '', sub = '', color?: Color) {
      roK.textContent = key;
      roV.textContent = value;
      roS.textContent = sub;
      roV.style.fill = color ? `var(--${color})` : '';
      if (!strip) return;
      strip.hidden = !key && !value;
      strip.innerHTML = '';
      for (const [cls, t] of [['k', key], ['v', value], ['k', sub]] as const) {
        if (!t) continue;
        const e = document.createElement('span');
        e.className = `pg-readout-${cls}`;
        e.textContent = t;
        if (cls === 'v' && color) e.style.color = `var(--${color})`;
        strip.append(e);
      }
    },
    showTip,
    hideTip,
    /** a part of the drawing: focusable, hidden until a chapter shows it, its spec shown on hover */
    part(spec: string) {
      const g = mk('g', { class: 'pg-part', tabindex: 0, role: 'img', 'aria-label': spec }, parts);
      g.dataset.spec = spec;
      gsap.set(g, { autoAlpha: 0 });
      g.addEventListener('mouseenter', () => showTip(g));
      g.addEventListener('focus', () => showTip(g));
      g.addEventListener('mouseleave', hideTip);
      g.addEventListener('blur', hideTip);
      return g;
    },
    /** a part's name in capitals with a smaller line under it; returns the smaller line */
    label(g: SVGGElement, x: number, y: number, text: string, sub = '') {
      mk('text', { class: 'pg-lbl', x, y, 'text-anchor': 'middle' }, g).textContent = text;
      const s = mk('text', { class: 'pg-lbl-s', x, y: y + 14, 'text-anchor': 'middle' }, g);
      s.textContent = sub;
      return s;
    },
    notes,
    nib,
    sheetNo,
    tip,
    /** the current chapter's build timeline (set by the stage) */
    build,
    /** jump the chapter's build to its end (pen off) so a try-it control never fights it; call first in every control */
    finishBuild() {
      const t = build.tl;
      if (t && t.progress() < 1) t.progress(1);
      nib.on = false;
    },
    /** start a try-it run on its own timeline; a new run with the same key kills the previous one, so rapid presses never overlap */
    rerun(key: string, play: (t: gsap.core.Timeline) => void) {
      runs.get(key)?.kill();
      const t = clock.timeline();
      runs.set(key, t);
      play(t);
      return t;
    },
    /** fade out the notes on the sheet now (e.g. build notes a try-it change made untrue); notes added afterwards stay.
     *  Elements marked `data-keep` survive. */
    fadeNotes() {
      const old = [...notes.children].filter((n) => !(n as SVGElement).dataset.keep);
      if (old.length) clock.to(old, { autoAlpha: 0, duration: 0.25, onComplete: () => old.forEach((n) => n.remove()) });
    },
  };
}

export type Kit = ReturnType<typeof createKit>;
