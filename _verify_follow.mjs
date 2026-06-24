// Verify that project card transforms follow scroll 1:1.
// Reads transform/opacity at fine-grained progress intervals so we
// can see the linear slide-in and the linear shrink (no easing, no
// transition delay).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');

const URL = 'http://127.0.0.1:5173/';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  async function scrollTo(p) {
    await page.evaluate((progress) => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: max * progress, behavior: 'instant' });
    }, p);
    // Wait one rAF so the scroll callback runs.
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
  }

  async function read(p) {
    return await page.evaluate((p) => {
      function snap(idx) {
        const card = document.querySelector(`[data-section="project-${idx}"] [data-project-card]`);
        if (!card) return null;
        const media = card.querySelector('.project-media');
        const body  = card.querySelector('.project-body');
        const cs = getComputedStyle(card);
        const ms = media ? getComputedStyle(media) : null;
        const bs = body  ? getComputedStyle(body)  : null;
        const cardM = cs.transform === 'none' ? null : cs.transform.match(/matrix\(([^)]+)\)/);
        const medM  = ms && ms.transform !== 'none' ? ms.transform.match(/matrix\(([^)]+)\)/) : null;
        const bodM  = bs && bs.transform !== 'none' ? bs.transform.match(/matrix\(([^)]+)\)/) : null;
        const cardScale = cardM ? parseFloat(cardM[1].split(',')[0]) : null;
        const cardTx = cardM ? parseFloat(cardM[1].split(',')[4]) : 0;
        const cardTy = cardM ? parseFloat(cardM[1].split(',')[5]) : 0;
        return {
          card: { opacity: cs.opacity, filter: cs.filter, scale: cardScale, tx: cardTx, ty: cardTy },
          media: ms ? { opacity: ms.opacity, tx: medM ? parseFloat(medM[1].split(',')[4]) : 0, ty: medM ? parseFloat(medM[1].split(',')[5]) : 0 } : null,
          body:  bs ? { opacity: bs.opacity, tx: bodM ? parseFloat(bodM[1].split(',')[4]) : 0, ty: bodM ? parseFloat(bodM[1].split(',')[5]) : 0 } : null,
        };
      }
      return { p: Math.round(p * 1000) / 1000, p1: snap(1), p2: snap(2), p3: snap(3) };
    }, p);
  }

  // Sample fine-grained progress points through P1's window.
  const samples = [];
  for (const p of [0.10, 0.16, 0.18, 0.20, 0.22, 0.24, 0.27, 0.30, 0.33, 0.36, 0.40, 0.50, 0.60, 0.70, 0.80]) {
    await scrollTo(p);
    samples.push(await read(p));
  }

  console.log('=== PROJECT 1 / 2 / 3 TRANSFORM FOLLOWING ===\n');
  console.log('progress | P1.media.tx | P1.body.tx  | P1.opacity | P1.card.scale | P1.card.ty | P2.media.tx | P3.media.tx');
  console.log('---------+-------------+-------------+------------+---------------+------------+-------------+-------------');
  for (const s of samples) {
    const p1 = s.p1;
    const p2 = s.p2;
    const p3 = s.p3;
    function fmt(n) { return n == null ? '—' : (n.toFixed ? n.toFixed(1) : n); }
    console.log(
      `  ${s.p.toFixed(2)}  | ` +
      `${fmt(p1?.media?.tx).padStart(11)} | ` +
      `${fmt(p1?.body?.tx).padStart(11)} | ` +
      `${fmt(p1?.media?.opacity).padStart(10)} | ` +
      `${fmt(p1?.card?.scale).padStart(13)} | ` +
      `${fmt(p1?.card?.ty).padStart(10)} | ` +
      `${fmt(p2?.media?.tx).padStart(11)} | ` +
      `${fmt(p3?.media?.tx).padStart(11)}`
    );
  }

  // Also test that scrolling back works (reverse direction).
  await scrollTo(0.22);
  const before = await read(0.22);
  await scrollTo(0.20);
  const after = await read(0.20);
  console.log('\n=== REVERSE FOLLOW TEST ===');
  console.log(`scroll 0.22 → media.tx = ${before.p1.media?.tx?.toFixed(2)}`);
  console.log(`scroll 0.20 → media.tx = ${after.p1.media?.tx?.toFixed(2)}  (should be ~+18px, direction reversed)`);

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(2); });