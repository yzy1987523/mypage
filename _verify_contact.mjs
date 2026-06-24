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
async function readContact() {
  return await page.evaluate(() => {
    const c = document.querySelector('[data-stage="contact"]');
    const cs = getComputedStyle(c);
    const m = cs.transform === 'none' ? null : cs.transform.match(/matrix\(([^)]+)\)/);
    return {
      opacity: cs.opacity,
      transform: cs.transform,
      scale: m ? parseFloat(m[1].split(',')[0]) : null,
      tx: m ? parseFloat(m[1].split(',')[4]) : 0,
      ty: m ? parseFloat(m[1].split(',')[5]) : 0,
    };
  });
}
// Contact slide window: 0.74 to 0.812 (0.072 = 72vh)
for (const [p, name] of [
  [0.74, '01-contact-start'],
  [0.76, '02-contact-25pct'],
  [0.78, '03-contact-55pct'],
  [0.80, '04-contact-83pct'],
  [0.85, '05-contact-hold'],
]) {
  await scrollTo(p);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const s = await readContact();
  console.log(`✓ ${name}.png (p=${p}) opacity=${s.opacity} scale=${s.scale} ty=${s.ty.toFixed(1)}`);
}
await browser.close();
