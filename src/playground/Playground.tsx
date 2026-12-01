// The topic page's optional "Playground" tab (ported from system-design-learn): an animated technical drawing of the topic, told in chapters.
// Lazy-loaded with its engine and GSAP; the topic's script loads on top (src/playground/topics/<topic-id>.ts).
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw } from 'lucide-react';
import { mountPlayground } from './engine/stage';
import { loadPlayground } from './registry';
import './playground.css';
import { ViewControls } from './ViewControls';

const HAS_KEYBOARD = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** `chapter`: 0-based chapter to open on (the `&ch=` deep link, 1-based in the URL) */
export default function Playground({ topicId, topicTitle, chapter = 0 }: { topicId: string; topicTitle: string; chapter?: number }) {
  const root = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let dispose: (() => void) | undefined;
    loadPlayground(topicId)
      ?.then((script) => {
        if (live && root.current) dispose = mountPlayground(root.current, script, chapter);
      })
      .catch(() => live && setFailed(true)); // a chunk that failed to load (offline)
    return () => {
      live = false;
      dispose?.();
    };
    // the chapter only picks where a freshly mounted playground opens; later chapter changes are the engine's own
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId]);

  if (failed) return <div className="pg-failed">The playground could not load. Check your connection and reload the page.</div>;

  return (
    <section className="pg" ref={root} aria-label={`${topicTitle}: playground`}>
      {/* on phones the drawing's readout shows here, above the panning sheet (engine: kit.readout) */}
      <div className="pg-readout" aria-live="polite" hidden />
      {/* on phones the sheet keeps a readable width and pans sideways inside this frame */}
      <div className="pg-pan">
        <div className="pg-sheet">
          {/* the effects canvas sits with the drawing so a zoom keeps bursts on their parts */}
          <ViewControls>
            <svg className="pg-dwg" viewBox="0 0 1200 680" role="img" />
            <canvas className="pg-fx" aria-hidden="true" />
          </ViewControls>
        </div>
      </div>
      <p className="pg-pan-hint">Drag the drawing sideways to see all of it.</p>

      <div className="pg-cap">
        <div className="pg-num" aria-hidden="true">
          01
        </div>
        <div aria-live="polite">
          <div className="pg-kind" />
          <h2 className="pg-title" />
          <div className="pg-body" />
        </div>
        <div className="pg-try" role="group" aria-label="Try it" />
      </div>

      <div className="pg-scrub">
        <button type="button" className="pg-iconbtn pg-play" aria-label="Pause">
          <Pause size={16} aria-hidden className="pg-ico-pause" />
          <Play size={16} aria-hidden className="pg-ico-play" />
        </button>
        <button type="button" className="pg-iconbtn pg-replay" aria-label="Replay this chapter">
          <RotateCcw size={16} aria-hidden />
        </button>
        <div className="pg-track">
          <div className="pg-bar">
            <i className="pg-fill" />
          </div>
          <div className="pg-marks" role="group" aria-label="Chapters" />
        </div>
        <button type="button" className="pg-btn pg-btn--primary pg-next">
          <span className="pg-next-lbl">Next</span>
          <ArrowRight size={16} aria-hidden className="pg-ico-next" />
          <RotateCcw size={16} aria-hidden className="pg-ico-top" />
        </button>
      </div>
      {HAS_KEYBOARD ? (
        <p className="pg-keys">
          <kbd>←</kbd> <kbd>→</kbd> chapter · <kbd>Space</kbd> pause · <kbd>R</kbd> replay · hover or focus a part of the drawing to read its spec
        </p>
      ) : (
        <p className="pg-keys">Tap a part of the drawing to read its spec</p>
      )}
    </section>
  );
}
