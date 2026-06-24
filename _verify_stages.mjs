import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

async function scrollTo(p) {
  await page.evaluate((progress) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: max * progress, behavior: 'instant' });
  }, p);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
}

async function read(p) {
  return await page.evaluate(() => {
    function snap(id) {
      const el = document.querySelector(`[data-stage="${id}"]`);
      if (!el) return null;
      const media = el.querySelector('.project-media');
      const body  = el.querySelector('.project-body');
      const cs = getComputedStyle(el);
      const ms = media ? getComputedStyle(media) : null;
      const bs = body  ? getComputedStyle(body)  : null;
      const rm = cs.transform === 'none' ? null : cs.transform.match(/matrix\(([^)]+)\)/);
      const mm = ms && ms.transform !== 'none' ? ms.transform.match(/matrix\(([^)]+)\)/) : null;
      const bm = bs && bs.transform !== 'none' ? bs.transform.match(/matrix\(([^)]+)\)/) : null;
      return {
        opacity: cs.opacity,
        scale: rm ? parseFloat(rm[1].split(',')[0]) : null,
        ty: rm ? parseFloat(rm[1].split(',')[5]) : 0,
        mediaTx: mm ? parseFloat(mm[1].split(',')[4]) : 0,
        mediaOpacity: ms ? ms.opacity : null,
        bodyTx: bm ? parseFloat(bm[1].split(',')[4]) : 0,
        bodyOpacity: bs ? bs.opacity : null,
      };
    }
    const fill = document.getElementById('progress-fill');
    const rail = document.getElementById('progress-rail');
    return {
      hero: snap('hero'),
      p1: snap('project-1'),
      p2: snap('project-2'),
      p3: snap('project-3'),
      contact: snap('contact'),
      progressWidth: fill ? fill.style.width : null,
      progressVisible: rail ? rail.classList.contains('is-visible') : null,
    };
  });
}

const samples = [];
for (const p of [0.02, 0.05, 0.08, 0.12, 0.16, 0.20, 0.24, 0.28, 0.32, 0.40, 0.48, 0.56, 0.64, 0.72, 0.80, 0.90, 0.98]) {
  await scrollTo(p);
  samples.push({ p, s: await read() });
}

console.log('=== STAGE STATES ===\n');
console.log('progress | active stage                | progress bar width');
console.log('---------+-----------------------------+-------------------');
for (const x of samples) {
  const s = x.s;
  // Find which stage has opacity > 0.5
  let active = 'none';
  for (const [k, name] of [['hero', 'hero'], ['p1', 'P1'], ['p2', 'P2'], ['p3', 'P3'], ['contact', 'contact']]) {
    if (s[k] && parseFloat(s[k].opacity) > 0.5) { active = name; break; }
  }
  // If multiple, find the one with most opacity
  let bestO = -1, bestN = 'none';
  for (const [k, name] of [['hero', 'hero'], ['p1', 'P1'], ['p2', 'P2'], ['p3', 'P3'], ['contact', 'contact']]) {
    const o = s[k] ? parseFloat(s[k].opacity) : 0;
    if (o > bestO) { bestO = o; bestN = name; }
  }
  console.log(`  ${x.p.toFixed(2)}  | ${bestN.padEnd(15)} (op=${bestO.toFixed(2)}) | ${s.progressWidth || '0%'}`);
}

console.log('\n=== ERRORS ===');
console.log(errors.length === 0 ? '✓ none' : errors.join('\n'));
await browser.close();
