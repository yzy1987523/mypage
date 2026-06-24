// ───────────────────────────────────────────────────────────────────
// Programmatic ASCII loader.
// Mirrors the visual feel of Igloo Inc.'s 100-frame head-mounted display
// animation: a sequence of "+ - =" characters shifting left/right like a
// rotating indicator. Frame generation is local — no data baked in.
// ───────────────────────────────────────────────────────────────────

const CHARS = ['+', '-', '='];
const FRAME_COUNT = 100;        // matches Igloo's keyframes count
const TICK_MS = 50;             // 20 fps — matches the 5s loop of the original
const LENGTH = 10;              // visible ASCII line length

/**
 * Starts writing ASCII frames into the given element.
 * Returns a stop() function to halt the animation.
 */
export function createAsciiLoader(el) {
  let frame = 0;
  let timer = null;

  const tick = () => {
    // Build a "rotating head" indicator. The left dashes grow,
    // then collapse, while the right side rebuilds — same choreography
    // as Igloo's `head` keyframes (see _igloo_analysis/...captured.html).
    const phase = frame % FRAME_COUNT;
    const k = phase % 20;                    // 5s / 0.25s per micro-phase
    const leftDashCount = Math.min(8, k + 1);
    const left = '-'.repeat(leftDashCount);

    // Right side: pattern that gradually flips between "==" cluster and "+" cluster.
    const rightLen = LENGTH - left.length;
    let right = '';
    for (let i = 0; i < rightLen; i++) {
      // Deterministic pseudo-random per frame+index for stable visual rhythm.
      const idx = (frame * 7 + i * 3) % CHARS.length;
      right += CHARS[idx];
    }

    el.textContent = left + right;
    frame = (frame + 1) % FRAME_COUNT;
  };

  // Run once immediately so the first paint isn't blank.
  tick();
  timer = setInterval(tick, TICK_MS);

  return function stop() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/**
 * Fades the loader out and removes it from the DOM after the CSS transition.
 */
export function hideLoader(loaderEl) {
  if (!loaderEl) return;
  // Two rAFs ensure the opacity transition kicks in reliably across browsers.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      loaderEl.classList.add('is-hidden');
    });
  });
  setTimeout(() => {
    if (loaderEl.parentNode) loaderEl.parentNode.removeChild(loaderEl);
  }, 1300);
}