import { gsap } from 'gsap';

// The prototypes were tuned on GSAP's stock defaults; the app sets its own globally (src/lib/gsap.ts).
export const DEFAULTS = { ease: 'power1.out', duration: 0.5 };

/**
 * Every playground tween lives on one private timeline, so pause, replay and unmount touch only the playground,
 * never the rest of the app's GSAP motion (the prototypes cleared and paused the global timeline).
 */
export function createClock() {
  const tl = gsap.timeline({ autoRemoveChildren: true, defaults: DEFAULTS });
  // a timeline with no children completes and leaves the global timeline: this keeps it running
  // (tl.to returns the timeline, not the tween, so build the tween first or clear() would kill it)
  const keepAlive = gsap.to({}, { duration: 1e7, ease: 'none' });
  tl.add(keepAlive, 0);
  const at = <T extends gsap.core.Animation>(a: T): T => {
    tl.add(a, tl.time());
    return a;
  };
  const call = (delay: number, fn: () => void) => at(gsap.delayedCall(delay, fn));
  return {
    to: (target: gsap.TweenTarget, vars: gsap.TweenVars) => at(gsap.to(target, { ...DEFAULTS, ...vars })),
    fromTo: (target: gsap.TweenTarget, from: gsap.TweenVars, to: gsap.TweenVars) => at(gsap.fromTo(target, from, { ...DEFAULTS, ...to })),
    call,
    timeline: (vars: gsap.TimelineVars = {}) => at(gsap.timeline({ defaults: DEFAULTS, ...vars })),
    /** run `fn` now-ish and then every `every` seconds until the chapter changes */
    loop(fn: () => void, every: number) {
      const go = () => {
        fn();
        call(every, go);
      };
      call(0.1, go);
    },
    clear: () =>
      tl.getChildren(false, true, true).forEach((c) => {
        if (c !== keepAlive) c.kill();
      }),
    pause: (p: boolean) => (p ? tl.pause() : tl.resume()),
    kill: () => tl.kill(),
  };
}

export type Clock = ReturnType<typeof createClock>;
