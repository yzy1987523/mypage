// ───────────────────────────────────────────────────────────────────
// Entry point: hydrate UI, start the scroll controller, then boot
// the 3D scene. The 3D scene subscribes to scroll progress on its
// own, so the boot order between scene init and scroll init doesn't
// matter — the first scroll event will fire both.
// ───────────────────────────────────────────────────────────────────

import './style.css';
import { initScene } from './scene.js';
import { initScrollController } from './scroll-controller.js';
import { hydrateProjects, PROJECTS } from './projects.js';
import { BRAND, TAGLINE } from './config.js';

// 1) Hydrate brand text.
const brandEl = document.querySelector('.brand');
const taglineEl = document.querySelector('.tagline');
if (brandEl) brandEl.textContent = BRAND;
if (taglineEl) taglineEl.textContent = TAGLINE;

// 2) Hydrate the 3 project cards from data.
hydrateProjects();

// 3) Start the scroll controller (no-op if user hasn't scrolled yet).
initScrollController();

// 4) Boot the 3D scene. It resolves after the intro animation completes.
const sceneReady = initScene(document.getElementById('webgl'));

// 5) Reveal the UI overlay once the scene is up. (Cards are driven by
//    scroll progress — see updateSectionVisibility in scene.js.)
const uiEl = document.getElementById('ui');
sceneReady
  .then(() => {
    if (uiEl) uiEl.style.opacity = '1';
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('[MyPage] scene failed:', err);
  });

// Expose project count for debugging.
if (typeof window !== 'undefined') {
  window.__mypage = { projectCount: PROJECTS.length };
}