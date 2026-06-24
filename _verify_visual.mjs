// Capture visual proof: 6 frames at carefully-chosen progress values
// so the user can see the linear follow + zero translateY.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Administrator/AppData/Roaming/npm/node_modules/playwright');

const URL = 'http://127.0.0.1:5173/';
const OUT = 'c:/Custom/ToolProjects/MyPage/_verify_follow_out';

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
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
  }

  // Capture P1 sliding in (linear follow)
  for (const [p, name] of [
    [0.10, '01-p1-hidden'],
    [0.18, '02-p1-mid-slide'],
    [0.22, '03-p1-late-slide'],
    [0.27, '04-p1-settled'],
    [0.33, '05-p1-mid-shrink'],
    [0.40, '06-p1-shrunk'],
    [0.46, '07-p2-settled'],
    [0.67, '08-p3-settled'],
    [0.90, '09-contact'],
  ]) {
    await scrollTo(p);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`✓ ${name}.png (p=${p})`);
  }

  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(2); });