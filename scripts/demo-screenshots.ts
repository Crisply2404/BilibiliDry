/**
 * Retake the README screenshots of the card from the built online demo (`npm run demo:build`
 * first); the animation at the top of the README comes from scripts/promo/demo-gif.ts:
 *
 *   PW_CHROMIUM=/path/to/chromium npx tsx scripts/demo-screenshots.ts
 */
import path from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { preview } from 'vite';

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'docs', 'screenshots');
const panel = (page: Page) => page.locator('#bilibilidry-card');
const waitPanel = (page: Page, text: string) =>
  page.waitForFunction((t) => ((document.getElementById('bilibilidry-card')?.shadowRoot?.querySelector('div') as HTMLElement | null)?.innerText ?? '').includes(t), text, { timeout: 30000 });

async function main() {
  const server = await preview({ configFile: 'vite.demo.config.ts', preview: { port: 0, strictPort: false } });
  const origin = server.resolvedUrls!.local[0];
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 })).newPage();
    // 页面上的两处提示只给第一次来的人看，截图里不要
    await page.addInitScript(() => sessionStorage.setItem('bdry-demo:guides', '["analyze","skip"]'));
    await page.goto(`${origin}video/BV1dryJsPit1/`);
    await waitPanel(page, 'B 站 AI 总结');
    await panel(page).screenshot({ path: path.join(OUT, 'official-summary.png') });

    await panel(page).locator('button', { hasText: '分析这个视频' }).click();
    await waitPanel(page, 'JS 新手常踩的 6 个坑');

    await panel(page).locator('nav button', { hasText: '问答' }).click();
    await panel(page).locator('button', { hasText: '有没有提到具体的数据或例子' }).click();
    await waitPanel(page, '处引用和字幕对得上');
    await page.waitForTimeout(500);
    await panel(page).screenshot({ path: path.join(OUT, 'qa.png') });
    console.log(`screenshots written to ${OUT}`);
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
