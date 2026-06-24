import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');
const OUT = 'c:/Custom/ToolProjects/MyPage/_verify_stages_out';
const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
async function scrollTo(p) {
  await page.evaluate((progress) => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: max * progress, behavior: 'instant' });
  }, p);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
}
// P1 shrink window: 0.20 (hold 70%) to 0.32 (next stage takes over) — full 35% range
for (const [p, name] of [
  [0.20, '01-p1-end-of-hold'],
  [0.22, '02-p1-shrink-early'],
  [0.26, '03-p1-shrink-mid'],
  [0.30, '04-p1-shrink-late'],
  [0.32, '05-p2-takes-over'],
]) {
  await scrollTo(p);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`✓ ${name}.png (p=${p})`);
}
await browser.close();
