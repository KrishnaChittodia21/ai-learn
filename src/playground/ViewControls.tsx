// Zoom, full screen and top view for the Playground's 3D model (a button stack in the stage's corner). Lazy: only
// the Playground imports it.
// - turning stays the model's own drag (engine/iso.ts); this adds zoom (the + / − buttons, a trackpad pinch,
//   ⌘/Ctrl + scroll, a two-finger pinch), "Top view", "Reset" and full screen;
// - Top view and Reset reach the model as a `pg-view` event on its svg;
// - full screen is the browser's own where it allows it, else (iPhone) the stage covers the page;
// - only a turnable 3D model gets any of this: a flat Playground drawing (no .pg-orbit) keeps none of it (CSS + `isModel`).
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Grid2x2, Hand, Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';

const MIN = 1;
const MAX = 4;
const clampK = (k: number) => Math.min(MAX, Math.max(MIN, k));

export function ViewControls({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  const [full, setFull] = useState<'' | 'native' | 'overlay'>('');
  const [used, setUsed] = useState(false);
  // the model says when its top view is on or off (a press, a reset, a chapter change or a hand turn)
  const [top, setTop] = useState(false);
  useEffect(() => {
    const svg = box.current?.querySelector('svg');
    const onTop = (e: Event) => setTop(!!(e as CustomEvent<boolean>).detail);
    svg?.addEventListener('pg-top', onTop);
    return () => svg?.removeEventListener('pg-top', onTop);
  }, []);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; k: number } | null>(null);
  const isModel = () => !!box.current?.querySelector('.pg-orbit');

  const zoomBy = useCallback((f: number) => {
    setUsed(true);
    setK((v) => clampK(v * f));
  }, []);
  const send = (what: 'top' | 'reset') => box.current?.querySelector('svg')?.dispatchEvent(new CustomEvent('pg-view', { detail: what }));
  const reset = () => {
    setK(1);
    send('reset');
  };

  // a trackpad pinch (and ⌘/Ctrl + scroll) arrives as a wheel event with ctrlKey; non-passive so it doesn't zoom the page
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((!e.ctrlKey && !e.metaKey) || !isModel()) return;
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.01));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // two fingers pinch-zoom (one finger is left to the model: it turns it, or scrolls the page on phones)
  const onDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()];
    if (ps.length === 2 && isModel()) pinch.current = { dist: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), k };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...pointers.current.values()];
    if (!pinch.current || ps.length !== 2) return;
    setUsed(true);
    setK(clampK((pinch.current.k * Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y)) / pinch.current.dist));
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  const toggleFull = async () => {
    const el = box.current;
    if (!el) return;
    if (full === 'native') return void document.exitFullscreen().catch(() => {});
    if (full === 'overlay') return setFull('');
    if (document.fullscreenEnabled && el.requestFullscreen) {
      try {
        await el.requestFullscreen();
        return;
      } catch {
        /* refused (e.g. inside a frame): fall back to the overlay */
      }
    }
    setFull('overlay');
  };
  useEffect(() => {
    const onChange = () => setFull((f) => (document.fullscreenElement === box.current ? 'native' : f === 'native' ? '' : f));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  useEffect(() => {
    if (full !== 'overlay') return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFull('');
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      html.style.overflow = was;
      window.removeEventListener('keydown', onKey);
    };
  }, [full]);

  // each button: its name (aria-label) and, on hover or keyboard focus, the name plus what it does (data-tip)
  const btn = (name: string, what: string, onClick: () => void, icon: ReactNode, extra: { on?: boolean; disabled?: boolean } = {}) => (
    <button type="button" className={`vc-btn ${extra.on ? 'on' : ''}`} aria-label={name} data-tip={`${name}\n${what}`} disabled={extra.disabled} onClick={onClick}>
      {icon}
    </button>
  );
  return (
    <div ref={box} className={`vc ${full ? 'vc-full' : ''} ${full === 'overlay' ? 'vc-overlay' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div className="vc-in" style={{ transform: `scale(${k})` }}>
        {children}
      </div>
      <div className="vc-stack" role="group" aria-label="View">
        {full
          ? btn('Exit full screen', 'Back to the page (Esc)', toggleFull, <Minimize2 size={17} aria-hidden />, { on: true })
          : btn('Full screen', 'Show the model on the whole screen', toggleFull, <Maximize2 size={17} aria-hidden />)}
        <span className="vc-sep" aria-hidden />
        {btn('Zoom in', 'Make the model bigger (or pinch)', () => zoomBy(1.25), <Plus size={17} aria-hidden />, { disabled: k >= MAX })}
        {btn('Zoom out', 'Make the model smaller', () => zoomBy(0.8), <Minus size={17} aria-hidden />, { disabled: k <= MIN })}
        <span className="vc-sep" aria-hidden />
        {top
          ? btn('Back to normal view', 'Leave the top view: back to the angle you had', () => send('top'), <Grid2x2 size={17} aria-hidden />, { on: true })
          : btn('Top view', 'Look straight down on the model (press again to go back)', () => send('top'), <Grid2x2 size={17} aria-hidden />)}
        {btn('Reset view', 'Back to the chapter’s camera and 100%', reset, <RotateCcw size={17} aria-hidden />)}
      </div>
      <span className={`vc-hint mono ${used && !full ? 'gone' : ''}`} aria-hidden>
        <Hand size={13} /> {full === 'native' ? 'Esc to exit full screen' : 'drag to turn · pinch to zoom'}
        {k > 1 && ` · ${Math.round(k * 100)}%`}
      </span>
    </div>
  );
}
