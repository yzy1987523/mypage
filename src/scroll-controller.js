// ───────────────────────────────────────────────────────────────────
// Scroll controller — a single rAF-throttled window scroll listener
// that computes a global progress (0 → 1) and dispatches it to
// subscribers. This avoids each subsystem independently hooking the
// scroll event (which would multiply work and risk layout thrash).
// ───────────────────────────────────────────────────────────────────

const subscribers = new Set();
let rafScheduled = false;
let lastProgress = -1;

/** Compute global scroll progress across the entire document. */
function computeProgress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(1, Math.max(0, window.scrollY / max));
}

/** Run all subscribers with the current progress. */
function flush() {
  rafScheduled = false;
  const progress = computeProgress();
  if (progress === lastProgress) return;   // skip if no change
  lastProgress = progress;
  for (const fn of subscribers) {
    try {
      fn(progress);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[scroll-controller] subscriber threw:', err);
    }
  }
}

function scheduleFlush() {
  if (rafScheduled) return;
  rafScheduled = true;
  requestAnimationFrame(flush);
}

/**
 * Subscribe to scroll progress updates.
 * @param {(progress: number) => void} fn  called with progress in [0, 1]
 * @returns {() => void}  unsubscribe
 */
export function onScrollProgress(fn) {
  subscribers.add(fn);
  // Fire once immediately so subscribers don't wait for the first scroll.
  fn(computeProgress());
  return () => subscribers.delete(fn);
}

/** Initialise the scroll listener. Idempotent. */
let initialised = false;
export function initScrollController() {
  if (initialised) return;
  initialised = true;
  window.addEventListener('scroll', scheduleFlush, { passive: true });
  window.addEventListener('resize', scheduleFlush, { passive: true });
  scheduleFlush();
}

/** Utility: linearly interpolate. */
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Smooth-step: maps a sub-range [p0, p1] of the global progress to [0, 1]
 * with eased ramps at both ends (so cards don't snap in/out).
 * Returns 0 outside [p0, p1], eased value inside.
 */
export function subProgress(globalProgress, p0, p1, ramp = 0.08) {
  if (globalProgress < p0 || globalProgress > p1) return 0;
  const local = (globalProgress - p0) / Math.max(0.0001, p1 - p0);
  // 0 → 1 over first `ramp`, hold, 1 → 0 over last `ramp`.
  const fadeIn = Math.min(1, local / ramp);
  const fadeOut = Math.min(1, (1 - local) / ramp);
  return Math.max(0, Math.min(fadeIn, fadeOut));
}