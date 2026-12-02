import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

// 用法：PW_CHROMIUM=... npx tsx scripts/promo/promo.ts
// 把 promo.html 截成商店要的两张宣传图：440×280（小）和 1400×560（大），放在 docs/brand/ 下
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const page = pathToFileURL(path.join(ROOT, 'scripts/promo/promo.html')).href;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
try {
  for (const [size, width, height] of [['small', 440, 280], ['large', 1400, 560]] as const) {
    const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await p.goto(`${page}?size=${size}`);
    await p.waitForLoadState('networkidle');
    await p.screenshot({ path: path.join(ROOT, `docs/brand/promo-${width}x${height}.png`), clip: { x: 0, y: 0, width, height } });
    await p.close();
  }
  console.log('saved');
} finally {
  await browser.close();
}
