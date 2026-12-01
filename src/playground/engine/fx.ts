// The canvas overlay: requests are photons with fading trails, arrivals and failures throw sparks, and the pen
// nib glows while a stroke is being drafted. Colours are read from CSS so the canvas follows the app theme.
import type { Clock } from './clock';
import type { Nib } from './pen';
import { reduceMotion } from './pen';
import { H, W } from './svg';
import type { Color, FxStyle } from './types';

type Photon = { x: number; y: number; c: Color; trail: number[] };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; c: Color };
const COLORS: Color[] = ['blue', 'cyan', 'amber', 'rose', 'mag', 'green', 'nib'];

export function createFx(root: HTMLElement, canvas: HTMLCanvasElement, clock: Clock, nib: Nib, style: FxStyle) {
  const ctx = canvas.getContext('2d')!;
  const photons = new Set<Photon>();
  const sparks: Spark[] = [];
  const colors = {} as Record<Color, string>;
  let dark = true;
  // the palette is light-dark() tokens, which a custom property keeps unresolved: let a probe's `color` resolve each one
  const probe = document.createElement('i');
  probe.hidden = true;
  root.append(probe);
  const readColors = () => {
    COLORS.forEach((c) => {
      probe.style.color = `var(--${c})`;
      colors[c] = getComputedStyle(probe).color;
    });
    dark = getComputedStyle(root).colorScheme !== 'light';
  };
  readColors();

  function fit() {
    const r = canvas.getBoundingClientRect();
    const d = window.devicePixelRatio || 1;
    canvas.width = r.width * d;
    canvas.height = r.height * d;
    ctx.setTransform((r.width * d) / W, 0, 0, (r.height * d) / H, 0, 0);
  }

  function burst(x: number, y: number, c: Color, n = 10) {
    if (reduceMotion()) return; // reduced motion: no flying debris
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 65;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c });
    }
  }

  /** Send a photon along `path`: either a fixed `dur`, or at `speed` px/s so a farther part visibly takes longer. */
  function fly(path: SVGGeometryElement, c: Color, o: { dur?: number; speed?: number; ease?: string; sparks?: number; onDone?: () => void } = {}) {
    const len = path.getTotalLength();
    const ph: Photon = { x: 0, y: 0, c, trail: [] };
    const p = { t: 0 };
    const place = () => {
      const pt = path.getPointAtLength(p.t * len);
      ph.x = pt.x;
      ph.y = pt.y;
    };
    return clock.to(p, {
      t: 1,
      duration: o.dur ?? len / (o.speed ?? 330),
      ease: o.ease ?? 'none',
      onStart() {
        place();
        photons.add(ph);
      },
      onUpdate: place,
      onComplete() {
        photons.delete(ph);
        if (o.sparks) burst(ph.x, ph.y, c, o.sparks);
        o.onDone?.();
      },
    });
  }

  function dot(x: number, y: number, r: number, fill: string | CanvasGradient) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  /** a soft round glow, the photon's halo and the nib */
  function glow(x: number, y: number, r: number, c: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    dot(x, y, r, g);
  }

  /** `frozen` (paused): photons and sparks hold still, trails keep their shape */
  function draw(dt: number, frozen: boolean) {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    const trails = !reduceMotion();
    const step = frozen ? 0 : dt;
    for (const ph of photons) {
      const c = colors[ph.c];
      if (trails) {
        if (!frozen) ph.trail.push(ph.x, ph.y);
        if (ph.trail.length > style.trail) ph.trail.splice(0, 2);
        ctx.strokeStyle = c;
        for (let i = 2; i < ph.trail.length; i += 2) {
          const k = i / ph.trail.length;
          ctx.globalAlpha = k * style.alpha;
          ctx.lineWidth = 1 + k * style.width;
          ctx.beginPath();
          ctx.moveTo(ph.trail[i - 2], ph.trail[i - 1]);
          ctx.lineTo(ph.trail[i], ph.trail[i + 1]);
          ctx.stroke();
        }
      }
      // on paper a soft glow reads as a smudge: keep it tight and faint
      ctx.globalAlpha = dark ? 1 : 0.55;
      glow(ph.x, ph.y, dark ? style.glow : style.glow * 0.55, c);
      ctx.globalAlpha = 1;
      dot(ph.x, ph.y, dark ? 2.3 : 2.8, dark ? '#fff' : c);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= step * 2.2;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * step;
      s.y += s.vy * step;
      ctx.globalAlpha = s.life;
      ctx.fillStyle = colors[s.c];
      ctx.fillRect(s.x - 1.25, s.y - 1.25, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
    if (nib.on) glow(nib.x, nib.y, 12, colors.nib);
  }

  const clear = () => {
    photons.clear();
    sparks.length = 0;
  };

  return { ctx, colors, isDark: () => dark, readColors, fit, fly, burst, glow, dot, draw, clear, dispose: () => probe.remove() };
}

export type Fx = ReturnType<typeof createFx>;
