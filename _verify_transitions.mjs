// Playwright transition-mid-frame verification.
// Captures screenshots *during* the slide-in and shrink-out animations
// to prove the transitions actually animate from the sides (not from
// below) and visibly shrink + fog over.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');
import { writeFileSync } from 'node:fs';

const URL = 'http://127.0.0.1:5173/';
const OUT = 'c:/Custom/ToolProjects/MyPage/_verify_transitions_out';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  console.log('▶ Loading', URL);
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  async function scrollTo(p) {
    await page.evaluate((progress) => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: max * progress, behavior: 'instant' });
    }, p);
  }

  // ── Capture 1: Project 1 mid-slide-in (early frame) ──────────
  // Scroll triggers the visibility class change. Capture ~50ms in so
  // we see the card partway through its slide from the sides.
  await scrollTo(0.255);   // just past proj1 visible threshold (~0.20)
  await page.waitForTimeout(60);    // very early in 1.4s transition
  await page.screenshot({ path: `${OUT}/01-p1-early-slidein.png` });
  console.log('✓ 01-p1-early-slidein.png (60ms in)');

  // ── Capture 1b: Project 1 mid-slide-in (mid frame) ───────────
  await page.waitForTimeout(300);   // ~360ms in
  await page.screenshot({ path: `${OUT}/01b-p1-mid-slidein.png` });
  console.log('✓ 01b-p1-mid-slidein.png (360ms in)');

  // ── Capture 2: Project 1 settled ──────────────────────────────
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/02-p1-settled.png` });
  console.log('✓ 02-p1-settled.png');

  // ── Capture 3: Project 1 mid-shrink (early) ───────────────────
  await scrollTo(0.355);   // just past proj1 shrinking threshold (0.34)
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${OUT}/03-p1-early-shrink.png` });
  console.log('✓ 03-p1-early-shrink.png (60ms in)');

  // ── Capture 3b: Project 1 mid-shrink (mid frame) ──────────────
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/03b-p1-mid-shrink.png` });
  console.log('✓ 03b-p1-mid-shrink.png (360ms in)');

  // ── Capture 4: Project 1 fully shrunk (mostly hidden) ─────────
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/04-p1-shrunk.png` });
  console.log('✓ 04-p1-shrunk.png');

  // ── Capture 5: Project 2 mid-slide-in (early) ─────────────────
  await scrollTo(0.455);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${OUT}/05-p2-early-slidein.png` });
  console.log('✓ 05-p2-early-slidein.png (60ms in)');

  // ── Capture 5b: Project 2 mid-slide-in (mid frame) ────────────
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/05b-p2-mid-slidein.png` });
  console.log('✓ 05b-p2-mid-slidein.png (360ms in)');

  // ── Capture 6: Project 2 settled ──────────────────────────────
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/06-p2-settled.png` });
  console.log('✓ 06-p2-settled.png');

  // ── Capture 7: Project 2 mid-shrink ───────────────────────────
  await scrollTo(0.555);
  await page.waitForTimeout(60);
  await page.screenshot({ path: `${OUT}/07-p2-early-shrink.png` });
  console.log('✓ 07-p2-early-shrink.png (60ms in)');

  // ── Capture 8: Hero fog-overwhelmed state (mid phase) ─────────
  await scrollTo(0.0);
  await page.waitForTimeout(500);
  await scrollTo(0.10);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/08-hero-mid-fog.png` });
  console.log('✓ 08-hero-mid-fog.png');

  // ── Capture 9: Just before contact, fully fogged ──────────────
  await scrollTo(0.83);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/09-fogged-end-of-projects.png` });
  console.log('✓ 09-fogged-end-of-projects.png');

  console.log('\n=== Console Errors ===');
  console.log(errors.length === 0 ? '✓ none' : errors.join('\n'));

  writeFileSync(`${OUT}/errors.json`, JSON.stringify({ errors }, null, 2));
  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });