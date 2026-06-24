// Playwright scroll-driven verification.
// Captures screenshots at progressive scroll positions and probes
// key DOM/scene state at each step.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');
import { writeFileSync } from 'node:fs';

const URL = 'http://127.0.0.1:5173/';
const OUT = 'c:/Custom/ToolProjects/MyPage/_verify_scroll_out';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const errors = [];
  const warnings = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning') warnings.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`));

  console.log('▶ Loading', URL);
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });

  // Wait for the intro animation to finish.
  await page.waitForTimeout(2500);

  // Helper: scroll to absolute scrollY (in px) and wait one rAF + 200ms.
  async function scrollToProgress(p) {
    await page.evaluate((progress) => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: max * progress, behavior: 'instant' });
    }, p);
    await page.waitForTimeout(450);   // let CSS transitions settle
  }

  // Helper: snapshot DOM + canvas state.
  async function snapshot(p) {
    return await page.evaluate((p) => {
      const fogEl = document.getElementById('fog-overlay');
      const heroVisible = document.querySelector('.hero-copy')?.classList.contains('is-visible');
      const proj1Vis = document.querySelector('[data-section="project-1"] [data-project-card]')?.classList.contains('is-visible');
      const proj1Shrink = document.querySelector('[data-section="project-1"] [data-project-card]')?.classList.contains('is-shrinking');
      const proj2Vis = document.querySelector('[data-section="project-2"] [data-project-card]')?.classList.contains('is-visible');
      const proj3Vis = document.querySelector('[data-section="project-3"] [data-project-card]')?.classList.contains('is-visible');
      const contactVis = document.querySelector('.contact-card')?.classList.contains('is-visible');
      const canvas = document.querySelector('#webgl canvas');
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return {
        scrollProgress: Math.round((window.scrollY / max) * 1000) / 1000,
        targetProgress: p,
        fogOpacity: fogEl ? parseFloat(getComputedStyle(fogEl).opacity).toFixed(3) : 'n/a',
        canvasW: canvas?.width,
        canvasH: canvas?.height,
        flags: {
          heroVisible,
          proj1Vis,
          proj1Shrink,
          proj2Vis,
          proj3Vis,
          contactVis,
        },
        docHeight: document.documentElement.scrollHeight,
        viewportH: window.innerHeight,
      };
    }, p);
  }

  // Capture every scroll phase.
  const phases = [
    { p: 0.00, label: '01-hero' },
    { p: 0.12, label: '02-fog-rising' },
    { p: 0.20, label: '03-fog-peak' },
    { p: 0.28, label: '04-project-1-visible' },
    { p: 0.36, label: '05-project-1-shrinking' },
    { p: 0.46, label: '06-project-2-visible' },
    { p: 0.56, label: '07-project-2-shrinking' },
    { p: 0.66, label: '08-project-3-visible' },
    { p: 0.76, label: '09-project-3-shrinking' },
    { p: 0.90, label: '10-contact' },
    { p: 1.00, label: '11-contact-end' },
  ];

  const report = [];
  for (const { p, label } of phases) {
    await scrollToProgress(p);
    await page.screenshot({ path: `${OUT}/${label}.png`, fullPage: false });
    const snap = await snapshot(p);
    console.log(`✓ ${label} (target=${p}) → scrollProgress=${snap.scrollProgress} fogOpacity=${snap.fogOpacity}`);
    report.push({ label, ...snap });
  }

  // Also capture a mobile shot at one phase.
  await page.setViewportSize({ width: 390, height: 844 });
  await scrollToProgress(0.28);
  await page.screenshot({ path: `${OUT}/12-mobile-project-1.png`, fullPage: false });
  console.log('✓ 12-mobile-project-1');

  writeFileSync(`${OUT}/report.json`, JSON.stringify({
    report,
    errors,
    warnings: warnings.slice(0, 10),
  }, null, 2));

  console.log('\n=== Console Errors ===');
  console.log(errors.length === 0 ? '✓ none' : errors.join('\n'));
  console.log('\n=== Console Warnings (first 10) ===');
  console.log(warnings.length === 0 ? '(none)' : warnings.slice(0, 10).join('\n'));

  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
})().catch((err) => {
  console.error('FATAL', err);
  process.exit(2);
});