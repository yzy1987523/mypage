// Read the live CSS transform/opacity at each phase transition so we
// have *data* proving the cards slide in from the sides.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');

const URL = 'http://127.0.0.1:5173/';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  async function scrollTo(p) {
    await page.evaluate((progress) => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: max * progress, behavior: 'instant' });
    }, p);
  }

  async function readTransforms(label) {
    return await page.evaluate((label) => {
      function getCard(s) { return document.querySelector(`[data-section="${s}"] [data-project-card]`); }
      const card1 = getCard('project-1');
      const card2 = getCard('project-2');
      function snap(card) {
        if (!card) return null;
        const cls = card.className;
        const cs = getComputedStyle(card);
        const media = card.querySelector('.project-media');
        const body  = card.querySelector('.project-body');
        return {
          classes: cls.replace('project-card project-card--', '').trim(),
          cardOpacity: cs.opacity,
          cardTransform: cs.transform,
          cardFilter: cs.filter,
          mediaTransform: media ? getComputedStyle(media).transform : null,
          mediaOpacity: media ? getComputedStyle(media).opacity : null,
          bodyTransform:  body  ? getComputedStyle(body).transform  : null,
          bodyOpacity:    body  ? getComputedStyle(body).opacity    : null,
        };
      }
      return { label, p1: snap(card1), p2: snap(card2) };
    }, label);
  }

  // Sample card transform at different points
  const samples = [];

  // At p=0.10 (no cards visible yet, but they exist in DOM)
  await scrollTo(0.10);
  await page.waitForTimeout(50);
  samples.push(await readTransforms('pre-visible (p=0.10)'));

  // At p=0.255 (just after proj1 visible threshold) + 30ms — very early
  await scrollTo(0.255);
  await page.waitForTimeout(30);
  samples.push(await readTransforms('proj1 visible +30ms'));

  // At p=0.255 + 200ms — mid
  await page.waitForTimeout(170);
  samples.push(await readTransforms('proj1 visible +200ms'));

  // At p=0.255 + 800ms — late
  await page.waitForTimeout(600);
  samples.push(await readTransforms('proj1 visible +800ms'));

  // At p=0.36 (proj1 shrinking) + 30ms
  await scrollTo(0.36);
  await page.waitForTimeout(30);
  samples.push(await readTransforms('proj1 shrinking +30ms'));

  // At p=0.36 + 400ms — mid-shrink
  await page.waitForTimeout(370);
  samples.push(await readTransforms('proj1 shrinking +400ms'));

  // At p=0.36 + 1200ms — fully shrunk
  await page.waitForTimeout(800);
  samples.push(await readTransforms('proj1 shrunk +1200ms'));

  console.log('=== TRANSFORM / OPACITY MATRICES ===\n');
  for (const s of samples) {
    console.log(`\n[${s.label}]`);
    if (s.p1) {
      const m = s.p1.mediaTransform.match(/matrix\(([^)]+)\)/);
      const b = s.p1.bodyTransform.match(/matrix\(([^)]+)\)/);
      const c = s.p1.cardTransform === 'none' ? 'none' : s.p1.cardTransform.match(/matrix\(([^)]+)\)/)?.[1];
      const med = m ? m[1].split(',').map(s=>s.trim()) : ['?'];
      const bod = b ? b[1].split(',').map(s=>s.trim()) : ['?'];
      const crd = c && c !== 'none' ? c.split(',').map(s=>s.trim()) : ['none'];
      console.log(`  proj1  classes: [${s.p1.classes}]`);
      console.log(`    card    : opacity=${s.p1.cardOpacity}  transform tx=${crd[4] ?? '?'}, ty=${crd[5] ?? '?'}, scale≈${crd[0]}  filter=${s.p1.cardFilter}`);
      console.log(`    media   : opacity=${s.p1.mediaOpacity}  transform tx=${med[4] ?? '?'}, ty=${med[5] ?? '?'}`);
      console.log(`    body    : opacity=${s.p1.bodyOpacity}  transform tx=${bod[4] ?? '?'}, ty=${bod[5] ?? '?'}`);
    }
  }

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(2); });