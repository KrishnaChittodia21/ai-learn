import type { Kit } from './stage';

export type Pt = { x: number; y: number };
/** Palette names; each is a CSS custom property on the playground (`var(--cyan)` …). */
export type Color = 'blue' | 'cyan' | 'amber' | 'rose' | 'mag' | 'green' | 'nib';

export interface Chapter {
  title: string;
  /** caption HTML, written by the script author (never user input) */
  body: string;
  /** HTML for the try-it panel; wire its controls in `onTry` */
  try?: () => string;
  onTry?: () => void;
  /** runs before `build`, also when an earlier chapter is fast-forwarded on the way to a later one */
  enter?: () => void;
  /** adds the chapter's choreography to `t` (positions in seconds) */
  build: (t: gsap.core.Timeline) => void;
  /** endless background motion once the chapter has played */
  ambient?: () => void;
}

export interface Scene {
  chapters: Chapter[];
  /** back to a blank sheet */
  reset: () => void;
  /** after fast-forwarding chapters before `i`: keep what they drew, drop their motion */
  settle?: (i: number) => void;
  /** simulation step, only while playing */
  tick?: (dt: number) => void;
  /** extra canvas drawing each frame, after photons and sparks */
  draw?: (ctx: CanvasRenderingContext2D, now: number, dt: number) => void;
}

/** How photons look: trail length (points), glow radius, trail opacity and width. */
export interface FxStyle {
  trail: number;
  glow: number;
  alpha: number;
  width: number;
}

export interface TopicScript {
  /** one short scrubber name per chapter; a topic's scene has one chapter per Learn section (tests/playground.test.ts) */
  marks: string[];
  /** the drawing's accessible description */
  label: string;
  titleBlock: { title: string; drawing: string; scale: string };
  fx?: Partial<FxStyle>;
  setup: (k: Kit) => Scene;
}
