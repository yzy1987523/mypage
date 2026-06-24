# MyPage — Igloo-style Scroll-driven 3D Portfolio

A scroll-driven 3D landing page that visually reproduces the atmosphere of [Igloo Inc.](https://www.igloo.inc/)'s homepage and then walks the visitor through three project showcases, each gated by an increasing fog curtain. The hero 3D world (icosahedron + cube fleet + Bloom) stays in the viewport the entire time, while the camera and the fog respond to the scroll.

> **Scope**: L1 visual reproduction + extended scroll narrative. The original site is a 1.5MB Three.js bundle; this project keeps the *look* and *feel* and rebuilds everything from scratch.

## What the page does

The page has 5 stacked sections, each 100vh tall. The total scroll length is therefore 5× the viewport, mapped to a global progress of `0 → 1`:

| Progress | Phase | Camera Z | 3D fog | CSS overlay | What's visible |
|---|---|---|---|---|---|
| `0.00 – 0.16` | **Hero** | `5.2 → 11` | `0 → 0.18` | `0 → 0.2` | Icosahedron + cube fleet; "A studio at the frontier." |
| `0.16 – 0.36` | **Project 01** | `11 → 17` | `0.18 → 0.32` | `0.2 → 0.45` | Aurora Chain slides in from the left |
| `0.36 – 0.56` | **Project 02** | `17 → 23` | `0.32 → 0.46` | `0.45 → 0.65` | Tundra Pay slides in from the right |
| `0.56 – 0.76` | **Project 03** | `23 → 30` | `0.46 → 0.62` | `0.65 → 0.85` | Polaris Studio slides in from the left |
| `0.76 – 1.00` | **Contact** | `30` | `0.62` | `0.85 → 1.0` | "Let's build something together." card fades in |

Within each phase, the *previous* card scales down and fades out (`.is-shrinking`) while the next card slides in (`.is-visible`). The fog opacity never resets to 0 between phases — it just keeps climbing, so the curtain progressively obscures the 3D world more and more.

## Quick Start

```bash
npm install
npm run dev          # → http://127.0.0.1:5173
npm run build        # → dist/
npm run preview      # → http://127.0.0.1:4173
```

Requires **Node.js 18+** (tested on Node 24.5).

## Tech Stack

| Layer | Library | Version |
|---|---|---|
| Build | Vite | ^5.4 |
| 3D | three | ^0.168 |
| Animation | GSAP | ^3.12 |
| Post-FX | postprocessing (vanruesc) | ^6.35 |
| Font | IBM Plex Mono (offline via `@fontsource`) | ^5.0 |

## Project Structure

```
MyPage/
├── index.html              # 5 stacked sections + fixed canvas + fixed UI + fog overlay
├── package.json
├── vite.config.js
├── public/
│   └── favicon.svg
├── src/
│   ├── main.js             # Entry: hydrates UI, starts scroll controller, boots scene
│   ├── style.css           # All section / card / overlay styles
│   ├── config.js           # BRAND / TAGLINE / COLORS — edit me!
│   ├── ascii-loader.js     # (legacy) kept for reference; not used in scroll narrative
│   ├── scene.js            # Three.js scene + scroll-driven camera/fog + Bloom
│   ├── scroll-controller.js  # rAF-throttled scroll → progress (0..1) → subscribers
│   └── projects.js         # 3 project data entries + DOM hydration
└── _igloo_analysis/        # Snapshot of the original site (kept for reference)
```

## How the Scroll Drive Works

1. `scroll-controller.js` registers a single `window` `scroll` listener (passive, rAF-throttled). It computes a single `progress ∈ [0, 1]` from `scrollY / maxScroll`.
2. Subscribers (`onScrollProgress(fn)`) are notified once on subscribe and then on every progress change.
3. `scene.js` subscribes and writes:
   - `cameraZTarget` (render loop lerps toward it for smooth dolly)
   - `scene.fog.density` (Three.js FogExp2 so meshes blend into the background)
   - `#fog-overlay.style.opacity` (CSS curtain that fully blocks the view between phases)
   - DOM classes (`.is-visible`, `.is-shrinking`) that drive the card transitions
4. `piecewise()` in `scene.js` maps the global progress onto per-phase camera Z and fog density keys.

### Performance notes

- **Single scroll listener** — every consumer reads from one rAF batch. No layout thrash from multiple handlers.
- **Camera lerp** — `camera.position.z` is interpolated toward `cameraZTarget` with `delta * 8` per frame; this dampens any micro-jitter from rAF batches without lag.
- **`FogExp2`** — exponential fog is O(1) per fragment and integrates into the post-process pass without an extra effect.
- **CSS overlay** — fixed-position div with `opacity`. No compositing cost beyond a single layer paint.
- **`will-change: opacity`** — only on the overlay; the rest of the DOM uses simple class-toggled transitions that the compositor can run on the GPU.
- **Card transitions** — `transform` + `opacity` only. No `top/left/width/height` reflows.
- **`@media (max-width: 760px)`** — cards collapse to a single column on small screens (mobile screenshot in `_verify_scroll_out/`).

## How to Customize

### 1. Rebrand

Edit [`src/config.js`](src/config.js):

```js
export const BRAND   = 'Your Brand';
export const TAGLINE = 'Your tagline here.';
export const COLORS  = {
  bg:     '#A0A5B1',  // page background
  light:  '#ffffff',  // primary highlight
  accent: '#cdd3df',  // cube fleet color
};
```

### 2. Edit / add project cards

Edit [`src/projects.js`](src/projects.js) — the `PROJECTS` array. The order in the array maps to the three project sections in the HTML. For each project:

```js
{
  num:   '01',
  title: 'Aurora Chain',
  desc:  'A consumer-grade on-chain social graph…',
  link:  '#',
  media: {
    stops: ['#cdd3df', '#A0A5B1', '#8a90a0'],  // 3 gradient stops for the placeholder
    label: 'Aurora Chain · demo reel',
  },
}
```

The "video" slot is currently a CSS gradient + grid + glow. To use a real `<video>`, replace the `.project-media` markup in `hydrateProjects()` and adjust `src/style.css` accordingly.

### 3. Tune the scroll phases

Edit `PHASE` and `ANCHOR` in [`src/scene.js`](src/scene.js):

```js
const PHASE = {
  hero:    { camZ: 5.2,  fog: 0.00 },
  proj1:   { camZ: 11.0, fog: 0.18 },
  proj2:   { camZ: 17.0, fog: 0.32 },
  proj3:   { camZ: 23.0, fog: 0.46 },
  contact: { camZ: 30.0, fog: 0.62 },
};

const ANCHOR = {
  heroStart: 0.00,
  heroEnd:   0.16,
  proj1End:  0.36,
  proj2End:  0.56,
  proj3End:  0.76,
  contactEnd: 1.00,
};
```

The fog overlay opacity curve lives in `fogOverlayOpacityFor(t)` — adjust if you want the curtain to feel lighter or heavier between phases.

### 4. Adjust the Bloom intensity

In `src/scene.js` inside `new BloomEffect({ ... })`:

```js
intensity: 1.4,              // 0.0 - 3.0  (raise for more glow)
luminanceThreshold: 0.35,    // 0.0 - 1.0  (lower = more pixels bloom)
kernelSize: KernelSize.LARGE // SMALL / MEDIUM / LARGE / HUGE
```

### 5. Change the hero copy

Edit the `<section class="scene-section" data-section="hero">` block in [`index.html`](index.html):

```html
<h1 class="hero-title">Your headline.</h1>
<p class="hero-sub">Your subtitle.</p>
```

## Verification

```bash
node _verify_scroll.mjs    # captures 11 scroll-phase screenshots + 1 mobile
ls _verify_scroll_out/     # 01-hero.png ... 11-contact-end.png + 12-mobile-*.png
```

The Playwright script in `_verify_scroll.mjs`:
- Loads the page and waits for the intro animation to finish.
- Scrolls through 11 progress positions (0 → 1) and captures a screenshot at each.
- Probes `scrollProgress`, `fog-overlay.opacity`, and card visibility classes.
- Switches to a mobile viewport and captures one more screenshot.
- Reports any console errors.

## What This Project Is NOT

- ❌ Not a 1:1 reverse-engineered clone of Igloo's 3D scene.
- ❌ Not SEO-optimised (scroll-driven canvas with overlay text; social meta tags are minimal).
- ❌ No SSR / routing — it's a single scroll page.
- ❌ No analytics, no wallet connect.
- ❌ Video placeholders are CSS gradients, not real `<video>` elements (swap them in via `hydrateProjects()` if you have real assets).

## License

MIT for the code in this repo. The original Igloo Inc. brand / logo / copy are not part of this project; they belong to Igloo Inc.