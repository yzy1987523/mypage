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
// P1 slide window: 0.08 to 0.152 (full 30% range, 0.072 = 72vh)
for (const [p, name] of [
  [0.08, '01-p1-slide-start'],
  [0.10, '02-p1-slide-25pct'],
  [0.12, '03-p1-slide-55pct'],
  [0.14, '04-p1-slide-83pct'],
  [0.16, '05-p1-slide-end-hold-start'],
]) {
  await scrollTo(p);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`✓ ${name}.png (p=${p})`);
}
await browser.close();
