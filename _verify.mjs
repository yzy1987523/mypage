// Playwright verification script — runs against the dev server at localhost:5173
// Captures screenshots, console errors, and basic interactions.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');
import { writeFileSync } from 'node:fs';

const URL = 'http://127.0.0.1:5173/';
const OUT = 'c:/Custom/ToolProjects/MyPage/_verify_out';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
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

  // Frame 1: loader should still be visible
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/01-loader.png`, fullPage: false });
  console.log('✓ Captured 01-loader.png');

  // Frame 2: mid-intro
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/02-mid-intro.png`, fullPage: false });
  console.log('✓ Captured 02-mid-intro.png');

  // Frame 3: after intro complete
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/03-final.png`, fullPage: false });
  console.log('✓ Captured 03-final.png');

  // Capture canvas pixel data to confirm something is rendered
  const canvasInfo = await page.evaluate(() => {
    const canvas = document.querySelector('#webgl canvas');
    if (!canvas) return { exists: false };
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return {
      exists: true,
      width: canvas.width,
      height: canvas.height,
      clientW: canvas.clientWidth,
      clientH: canvas.clientHeight,
      hasGL: !!ctx,
      loaderHidden: document.getElementById('loader')?.classList.contains('is-hidden') ?? null,
      loaderRemoved: !document.getElementById('loader'),
      uiVisible: document.getElementById('ui')?.classList.contains('is-visible') ?? null,
      brandText: document.querySelector('.brand')?.textContent,
      taglineText: document.querySelector('.tagline')?.textContent,
    };
  });
  console.log('Canvas info:', JSON.stringify(canvasInfo, null, 2));

  // Frame 4: simulate drag to rotate the scene
  await page.mouse.move(960, 540);
  await page.mouse.down();
  await page.mouse.move(1200, 540, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/04-after-drag.png`, fullPage: false });
  console.log('✓ Captured 04-after-drag.png');

  // Frame 5: hover over hero to trigger highlight
  await page.mouse.move(960, 540);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/05-hover.png`, fullPage: false });
  console.log('✓ Captured 05-hover.png');

  // Mobile screenshot
  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/06-mobile.png`, fullPage: false });
  console.log('✓ Captured 06-mobile.png');

  console.log('\n=== Console Errors ===');
  console.log(errors.length === 0 ? '✓ none' : errors.join('\n'));
  console.log('\n=== Console Warnings ===');
  console.log(warnings.length === 0 ? '(none)' : warnings.slice(0, 5).join('\n'));

  writeFileSync(`${OUT}/report.json`, JSON.stringify({
    canvasInfo,
    errors,
    warnings: warnings.slice(0, 20),
  }, null, 2));

  await browser.close();
  process.exit(errors.length > 0 ? 1 : 0);
})().catch((err) => {
  console.error('FATAL', err);
  process.exit(2);
});