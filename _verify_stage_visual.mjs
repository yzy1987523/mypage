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
// Now scroll container is 1000vh, so each progress unit = 10vh of scroll.
// Take samples: 0, 0.10 (P1 just slid in), 0.20 (P1 hold mid), 0.30 (P1 hold late, near shrink)
for (const [p, name] of [
  [0.04, '01-hero'],
  [0.10, '02-p1-slide'],
  [0.20, '03-p1-hold-50pct'],
  [0.27, '04-p1-hold-95pct'],
  [0.32, '05-p2-appears'],
  [0.46, '06-p2-hold-50pct'],
  [0.62, '07-p3-hold-50pct'],
  [0.85, '08-contact-hold'],
]) {
  await scrollTo(p);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`✓ ${name}.png (p=${p})`);
}
await browser.close();
