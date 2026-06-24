// ───────────────────────────────────────────────────────────────────
// Three.js scene — scroll-driven.
// The 3D world (icosahedron + cube fleet + Bloom) lives here, but the
// camera and the fog are now driven by the scroll progress reported
// from scroll-controller.js. The scene itself still self-rotates the
// hero and orbits the cube fleet, so the world feels alive even when
// the scroll is at rest.
// ───────────────────────────────────────────────────────────────────

import * as THREE from 'three';
import { gsap } from 'gsap';
import {
  EffectComposer,
  EffectPass,
  RenderPass,
  BloomEffect,
  KernelSize,
  BlendFunction,
} from 'postprocessing';

import { COLORS } from './config.js';
import { onScrollProgress, lerp } from './scroll-controller.js';

const BG_COLOR = new THREE.Color(COLORS.bg);
const LIGHT_COLOR = new THREE.Color(COLORS.light);
const ACCENT_COLOR = new THREE.Color(COLORS.accent);

// Camera/fog values per scroll phase (global progress 0 → 1).
// Fog density ramps aggressively so the 3D scene is *visibly* swallowed
// between phases — the hero is fully obscured by mid-proj1, the
// icosahedron is invisible through all of proj2/3/contact.
const PHASE = {
  hero:     { camZ: 5.2,  fog: 0.00 },
  proj1:    { camZ: 11.0, fog: 0.32 },
  proj2:    { camZ: 17.0, fog: 0.55 },
  proj3:    { camZ: 23.0, fog: 0.78 },
  contact:  { camZ: 30.0, fog: 0.95 },
};

// Anchor positions of each phase boundary (global progress).
const ANCHOR = {
  heroStart:     0.00,
  heroEnd:       0.16,   // hero camera/fog fully reach proj1 values
  proj1End:      0.36,
  proj2End:      0.56,
  proj3End:      0.76,
  contactEnd:    1.00,
};

/**
 * Smoothly blend a property across a 4-key control point array.
 * @param {number} t       progress in [0,1]
 * @param {Array<[number, number]>} keys  sorted (position, value) pairs
 */
function piecewise(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, va] = keys[i];
    const [b, vb] = keys[i + 1];
    if (t >= a && t <= b) {
      const k = (t - a) / Math.max(0.0001, b - a);
      return lerp(va, vb, k);
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * Initialise the 3D scene into the given container.
 * Returns a Promise that resolves once the intro animation has completed.
 */
export function initScene(container) {
  const { clientWidth: w, clientHeight: h } = container;

  // ── Renderer ──────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  renderer.setClearColor(BG_COLOR, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  // ── Scene & camera ────────────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.background = BG_COLOR;
  scene.fog = new THREE.FogExp2(BG_COLOR.getHex(), 0.0);

  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
  camera.position.set(0, 0, PHASE.hero.camZ);

  // ── Lighting ──────────────────────────────────────────────────────
  const ambient = new THREE.AmbientLight(LIGHT_COLOR, 0.45);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(LIGHT_COLOR, 1.6);
  keyLight.position.set(3, 4, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(ACCENT_COLOR, 0.8);
  rimLight.position.set(-4, -2, -3);
  scene.add(rimLight);

  // ── Main geometry: icosahedron ────────────────────────────────────
  const heroGeo = new THREE.IcosahedronGeometry(1, 1);
  const heroMat = new THREE.MeshStandardMaterial({
    color: LIGHT_COLOR,
    metalness: 0.35,
    roughness: 0.32,
    emissive: LIGHT_COLOR,
    emissiveIntensity: 0.08,
    flatShading: true,
  });
  const hero = new THREE.Mesh(heroGeo, heroMat);
  hero.scale.setScalar(0.001);
  hero.userData.isHero = true;
  scene.add(hero);

  // ── Wireframe overlay on the hero ────────────────────────────────
  const wireGeo = new THREE.IcosahedronGeometry(1.02, 1);
  const wireMat = new THREE.MeshBasicMaterial({
    color: LIGHT_COLOR,
    wireframe: true,
    transparent: true,
    opacity: 0.18,
  });
  const wire = new THREE.Mesh(wireGeo, wireMat);
  wire.scale.setScalar(0.001);
  scene.add(wire);

  // ── Cube fleet ────────────────────────────────────────────────────
  const cubes = [];
  const cubeGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const cubeMat = new THREE.MeshStandardMaterial({
    color: ACCENT_COLOR,
    metalness: 0.2,
    roughness: 0.55,
    emissive: LIGHT_COLOR,
    emissiveIntensity: 0.15,
  });

  const CUBE_COUNT = 14;
  for (let i = 0; i < CUBE_COUNT; i++) {
    const cube = new THREE.Mesh(cubeGeo, cubeMat);
    const t = i / CUBE_COUNT;
    const angle = t * Math.PI * 2;
    const radius = 2.1 + Math.sin(t * 12.0) * 0.35;
    const height = Math.sin(t * Math.PI * 2 + 1.2) * 0.9;
    cube.position.set(
      Math.cos(angle) * radius,
      height,
      Math.sin(angle) * radius,
    );
    cube.scale.setScalar(0.001);
    cube.userData.spin = (i % 2 === 0 ? 1 : -1) * (0.4 + (i % 5) * 0.18);
    cube.userData.orbit = 0.0015 + (i % 3) * 0.0007;
    cube.userData.baseAngle = angle;
    cube.userData.radius = radius;
    cube.userData.height = height;
    scene.add(cube);
    cubes.push(cube);
  }

  // ── Post-processing: Bloom (vanruesc/postprocessing) ─────────────
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
  });
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new BloomEffect({
    intensity: 1.4,
    luminanceThreshold: 0.35,
    luminanceSmoothing: 0.4,
    kernelSize: KernelSize.LARGE,
    blendFunction: BlendFunction.ADD,
  });
  composer.addPass(new EffectPass(camera, bloom));

  // ── Intro animation (GSAP) ────────────────────────────────────────
  // The intro animates the camera and geometries into their hero state.
  // After this completes, scroll takes over driving the camera.
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro
    .to(hero.scale, { x: 1, y: 1, z: 1, duration: 1.4 }, 0)
    .to(wire.scale, { x: 1, y: 1, z: 1, duration: 1.4 }, 0.1)
    .to(
      cubes.map((c) => c.scale),
      {
        x: 1, y: 1, z: 1,
        duration: 1.0,
        stagger: { each: 0.04, from: 'random' },
        ease: 'back.out(1.6)',
      },
      0.2,
    );

  // ── Scroll-driven state (camera + fog) ────────────────────────────
  const fogOverlay = document.getElementById('fog-overlay');

  // Keys for camera z across the whole scroll range.
  const camKeys = [
    [ANCHOR.heroStart,  PHASE.hero.camZ],
    [ANCHOR.heroEnd,    PHASE.proj1.camZ],
    [ANCHOR.proj1End,   PHASE.proj2.camZ],
    [ANCHOR.proj2End,   PHASE.proj3.camZ],
    [ANCHOR.proj3End,   PHASE.contact.camZ],
    [ANCHOR.contactEnd, PHASE.contact.camZ],
  ];

  // Keys for Three.js fog density across the whole scroll range.
  // The visual "curtain" between phases is handled by the CSS overlay,
  // but we still ramp the 3D fog up so meshes integrate into the bg.
  const fogKeys = [
    [ANCHOR.heroStart,  PHASE.hero.fog],
    [ANCHOR.heroEnd,    PHASE.proj1.fog],
    [ANCHOR.proj1End,   PHASE.proj2.fog],
    [ANCHOR.proj2End,   PHASE.proj3.fog],
    [ANCHOR.proj3End,   PHASE.contact.fog],
    [ANCHOR.contactEnd, PHASE.contact.fog],
  ];

  // CSS overlay opacity peaks between phases to "block the view".
  // Aligned with PROJECTS_PHASES below — overlay ramps up during each
  // .shrink window so the user sees the fog actually swallow the
  // card as it scales down + blurs.
  function fogOverlayOpacityFor(t) {
    // Hero: 0 → 0.55 (hero scene is fully fogged by t=0.15)
    if (t <= 0.15) return lerp(0, 0.55, t / 0.15);
    // P1 visible: hold at 0.55
    if (t <= 0.30) return 0.55;
    // P1 shrink (0.30 → 0.36): ramp 0.55 → 0.70
    if (t <= 0.36) return lerp(0.55, 0.70, (t - 0.30) / 0.06);
    // P2 visible: hold at 0.70
    if (t <= 0.51) return 0.70;
    // P2 shrink (0.51 → 0.57): ramp 0.70 → 0.85
    if (t <= 0.57) return lerp(0.70, 0.85, (t - 0.51) / 0.06);
    // P3 visible: hold at 0.85
    if (t <= 0.72) return 0.85;
    // P3 shrink (0.72 → 0.78): ramp 0.85 → 0.95
    if (t <= 0.78) return lerp(0.85, 0.95, (t - 0.72) / 0.06);
    // contact: 0.95 → 1.0
    return lerp(0.95, 1.0, (t - 0.78) / 0.22);
  }

  // ── Stage layout ─────────────────────────────────────────────────
  // Every project + contact card lives in the SAME fixed viewport
  // (#stage). The page is *not* paginated — the user just keeps
  // scrolling and each card slides in, holds, then shrinks out.
  //
  // Each STAGE is a window on the global scroll progress. Inside the
  // window the stage runs through 3 sub-phases:
  //
  //     slide         hold                shrink
  //   ┌─────────────┬─────────────┬─────────────────────────┐
  //   │ 0%      30%            65%                       100% │  of [from, to]
  //   └──────────────────────────────────────────────────────┘
  //
  //   • slide   (30%) — media / body slide in from ±90px (projects)
  //                    OR the whole root element slides up 40px from
  //                    below (contact), slow enough that the user
  //                    sees them travel into place
  //   • hold    (35%) — card at full size; the progress bar at the
  //                    bottom fills 0 → 100%
  //   • shrink  (35%) — scale 1 → 0.7, opacity 1 → 0, blur 0 → 3px
  //                    deliberately slow so the user actually sees
  //                    the card dissolve into the fog
  //
  // The final stage can opt out of `shrink` with `noShrink: true` —
  // it just stays at full size once the progress bar fills. This is
  // what we want for the contact card: it should be the *end* of the
  // scroll, not a stage that disappears.
  const STAGES = [
    { id: 'hero',      from: 0.00, to: 0.10, hasMedia: false },
    { id: 'project-1', from: 0.08, to: 0.32, hasMedia: true,  slideFrom: 'left'   },
    { id: 'project-2', from: 0.30, to: 0.54, hasMedia: true,  slideFrom: 'right'  },
    { id: 'project-3', from: 0.52, to: 0.76, hasMedia: true,  slideFrom: 'left'   },
    { id: 'contact',   from: 0.74, to: 1.00, hasMedia: false, slideFrom: 'bottom', noShrink: true },
  ];
  const SLIDE_DISTANCE = 90;       // px off-screen for left/right slides
  const SLIDE_DISTANCE_Y = 40;     // px off-screen for bottom slide (contact)
  const SLIDE_END = 0.30;          // end of slide sub-phase
  const HOLD_END  = 0.65;          // end of hold sub-phase (start of shrink)

  // Cache stage DOM nodes once.
  const stageEls = {};
  for (const s of STAGES) {
    const root = document.querySelector(`[data-stage="${s.id}"]`);
    if (!root) continue;
    stageEls[s.id] = {
      root,
      media: root.querySelector('.project-media'),
      body:  root.querySelector('.project-body'),
    };
  }
  const progressFill = document.getElementById('progress-fill');
  const progressRail = document.getElementById('progress-rail');
  const brandRight   = document.getElementById('brand-right');

  // Default hidden state for every stage.
  for (const s of STAGES) {
    const els = stageEls[s.id];
    if (!els) continue;
    if (s.hasMedia) {
      const isLeft = s.slideFrom === 'left';
      els.media.style.transform = `translate3d(${isLeft ? -SLIDE_DISTANCE : SLIDE_DISTANCE}px, 0, 0)`;
      els.body .style.transform = `translate3d(${isLeft ?  SLIDE_DISTANCE : -SLIDE_DISTANCE}px, 0, 0)`;
      els.media.style.opacity = '0';
      els.body .style.opacity = '0';
    }
    els.root.style.opacity = '0';
    const rootOff = s.slideFrom === 'bottom' ? `translate3d(0, ${SLIDE_DISTANCE_Y}px, 0) ` : '';
    els.root.style.transform = `scale(0.7) ${rootOff}`.trim();
    els.root.style.filter = 'blur(3px)';
  }

  let cameraZTarget = PHASE.hero.camZ;
  let scrollProgress = 0;
  let activeHold = null;   // { id, k } — set by updateStages, drives the bar
  const unsubscribeScroll = onScrollProgress((p) => {
    scrollProgress = p;

    // Camera Z (smoothed in the render loop, but write target here)
    const targetZ = piecewise(p, camKeys);
    cameraZTarget = targetZ;

    // 3D fog density
    const fogDensity = piecewise(p, fogKeys);
    scene.fog.density = fogDensity;

    // CSS overlay opacity
    if (fogOverlay) {
      fogOverlay.style.opacity = fogOverlayOpacityFor(p).toFixed(3);
    }

    // Stage visibility / transforms (no CSS transition).
    updateStages(p);

    // "Scroll to explore" hint fades out as soon as the user starts.
    if (brandRight) {
      brandRight.style.opacity = p < 0.04 ? '0.7' : '0';
    }
  });

  // Track the active hold stage so we can drive the progress bar.
  // (activeHold is declared above, before onScrollProgress, to avoid TDZ.)

  function updateStages(p) {
    let holdStage = null;
    for (const s of STAGES) {
      const els = stageEls[s.id];
      if (!els) continue;

      const range = s.to - s.from;
      const t = (p - s.from) / range;     // -∞ → +∞ (linear; we'll clamp)

      if (t < 0 || t > 1) {
        // Off — stage is fully out of view.
        if (s.hasMedia) {
          const isLeft = s.slideFrom === 'left';
          els.media.style.transform = `translate3d(${isLeft ? -SLIDE_DISTANCE : SLIDE_DISTANCE}px, 0, 0)`;
          els.body .style.transform = `translate3d(${isLeft ?  SLIDE_DISTANCE : -SLIDE_DISTANCE}px, 0, 0)`;
          els.media.style.opacity = '0';
          els.body .style.opacity = '0';
        }
        els.root.style.opacity = '0';
        const rootOff = s.slideFrom === 'bottom' ? ` translate3d(0, ${SLIDE_DISTANCE_Y}px, 0)` : '';
        els.root.style.transform = `scale(0.7)${rootOff}`;
        els.root.style.filter = 'blur(3px)';
        continue;
      }

      if (t < SLIDE_END) {
        // ── SLIDE IN ──
        //   projects: media / body slide from ±90px to 0
        //   contact:  whole card slides up 40px from below
        const k = t / SLIDE_END;
        if (s.hasMedia) {
          const isLeft = s.slideFrom === 'left';
          const mediaOff = (isLeft ? -1 : 1) * SLIDE_DISTANCE * (1 - k);
          const bodyOff  = (isLeft ?  1 : -1) * SLIDE_DISTANCE * (1 - k);
          els.media.style.transform = `translate3d(${mediaOff}px, 0, 0)`;
          els.body .style.transform = `translate3d(${bodyOff}px, 0, 0)`;
          els.media.style.opacity = k.toFixed(3);
          els.body .style.opacity = k.toFixed(3);
        }
        const rootY = s.slideFrom === 'bottom' ? SLIDE_DISTANCE_Y * (1 - k) : 0;
        const rootOff = rootY ? ` translate3d(0, ${rootY}px, 0)` : '';
        els.root.style.opacity = '1';
        els.root.style.transform = `scale(1)${rootOff}`;
        els.root.style.filter = 'blur(0px)';
      } else if (t < HOLD_END) {
        // ── HOLD ── fully visible. The progress bar fills here.
        const k = (t - SLIDE_END) / (HOLD_END - SLIDE_END);  // 0 → 1
        if (s.hasMedia) {
          els.media.style.transform = 'translate3d(0, 0, 0)';
          els.body .style.transform = 'translate3d(0, 0, 0)';
          els.media.style.opacity = '1';
          els.body .style.opacity = '1';
        }
        els.root.style.opacity = '1';
        els.root.style.transform = 'scale(1)';
        els.root.style.filter = 'blur(0px)';
        holdStage = { id: s.id, k };
      } else {
        // ── SHRINK ── scale 1 → 0.7, opacity 1 → 0, blur 0 → 3px
        // (skipped for stages with `noShrink: true` — they stay at
        // full size and the progress bar holds at 100% until the end
        // of the scroll)
        if (s.noShrink) {
          // Stay in hold state — progress bar is at 100%.
          if (s.hasMedia) {
            els.media.style.transform = 'translate3d(0, 0, 0)';
            els.body .style.transform = 'translate3d(0, 0, 0)';
            els.media.style.opacity = '1';
            els.body .style.opacity = '1';
          }
          els.root.style.opacity = '1';
          els.root.style.transform = 'scale(1)';
          els.root.style.filter = 'blur(0px)';
          holdStage = { id: s.id, k: 1 };
        } else {
          const k = (t - HOLD_END) / (1 - HOLD_END);  // 0 → 1
          if (s.hasMedia) {
            els.media.style.transform = 'translate3d(0, 0, 0)';
            els.body .style.transform = 'translate3d(0, 0, 0)';
            els.media.style.opacity = '1';
            els.body .style.opacity = '1';
          }
          const scale   = (1 - 0.3 * k).toFixed(3);
          const opacity = (1 - k).toFixed(3);
          const blurPx  = (3 * k).toFixed(2);
          els.root.style.opacity = opacity;
          els.root.style.transform = `scale(${scale})`;
          els.root.style.filter = `blur(${blurPx}px)`;
        }
      }
    }
    activeHold = holdStage;
    updateProgressBar(holdStage);
  }

  function updateProgressBar(holdStage) {
    if (!progressFill || !progressRail) return;
    if (holdStage) {
      progressRail.classList.add('is-visible');
      progressFill.style.width = (holdStage.k * 100).toFixed(2) + '%';
    } else {
      progressRail.classList.remove('is-visible');
      progressFill.style.width = '0%';
    }
  }

  function setStyle(el, props) {
    for (const k in props) el.style[k] = props[k];
  }

  // ── Resize handling ───────────────────────────────────────────────
  const onResize = () => {
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    renderer.setSize(cw, ch, false);
    composer.setSize(cw, ch);
    camera.aspect = cw / ch;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', onResize);

  // ── Render loop ───────────────────────────────────────────────────
  const clock = new THREE.Clock();
  let running = true;

  const tick = () => {
    if (!running) return;
    requestAnimationFrame(tick);

    const delta = clock.getDelta();
    const elapsed = clock.elapsedTime;

    // Smoothly approach the scroll-driven camera target.
    // (Lerp dampens any jitter from the rAF-throttled scroll updates.)
    camera.position.z += (cameraZTarget - camera.position.z) * Math.min(1, delta * 8);

    // Hero: gentle self-rotation.
    hero.rotation.y += delta * 0.35;
    hero.rotation.x = Math.sin(elapsed * 0.4) * 0.18;
    wire.rotation.copy(hero.rotation);

    // Cube fleet: orbit + spin.
    for (let i = 0; i < cubes.length; i++) {
      const c = cubes[i];
      const a = c.userData.baseAngle + elapsed * c.userData.orbit * 8;
      const r = c.userData.radius + Math.sin(elapsed * 0.6 + i) * 0.12;
      const h = c.userData.height + Math.cos(elapsed * 0.45 + i * 0.7) * 0.18;
      c.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      c.rotation.x += delta * c.userData.spin;
      c.rotation.y += delta * c.userData.spin * 0.7;
    }

    composer.render(delta);
  };

  // Defer first frame until next tick so the canvas has a sized layout.
  const ready = new Promise((resolve) => {
    requestAnimationFrame(() => {
      tick();
      const finishAt = (intro.duration() || 1.4) * 1000 + 150;
      setTimeout(resolve, finishAt);
    });
  });

  // Cleanup helper exposed for hot-reload friendliness.
  ready.dispose = () => {
    running = false;
    unsubscribeScroll();
    window.removeEventListener('resize', onResize);
    composer.dispose();
    renderer.dispose();
    heroGeo.dispose();
    heroMat.dispose();
    wireGeo.dispose();
    wireMat.dispose();
    cubeGeo.dispose();
    cubeMat.dispose();
    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
  };

  return ready;
}