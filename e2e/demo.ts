/**
 * Smoke test of the built online demo (`npm run demo:build` first):
 *
 *   PW_CHROMIUM=/path/to/chromium npm run e2e:demo
 *
 * The demo's scripted model recognises requests by the extension's own prompts, so a prompt
 * change the demo does not follow would leave it silently broken. This runs the visitor's path:
 * Bilibili's summary in the right-column card, analysis onto the progress bar, the skip button,
 * a question, the drawer in web fullscreen, the library agent, the dashboard.
 */
import { chromium, type Locator, type Page } from 'playwright-core';
import { preview } from 'vite';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`✗ ${msg}`);
  console.log(`✓ ${msg}`);
}

const cardText = () => (document.getElementById('bilibilidry-card')?.shadowRoot?.querySelector('div') as HTMLElement | null)?.innerText ?? '';
const panelText = (page: Page) => page.evaluate(cardText);

async function waitPanel(page: Page, text: string, timeout = 30000) {
  try {
    await page.waitForFunction(`(${cardText})().includes(${JSON.stringify(text)})`, null, { timeout });
  } catch (err) {
    console.error(`panel text while waiting for "${text}":\n${(await panelText(page)).slice(0, 800)}`);
    throw err;
  }
}

/** The panel card the content script puts in the right column (Playwright locators pierce its shadow root). */
const panel = (page: Page) => page.locator('#bilibilidry-card');

/** 产品标志的小毛巾图片已经读出来，并且按原大 16 像素显示 */
const markShown = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth === 16 && el.getBoundingClientRect().width === 16);

async function main() {
  const server = await preview({ configFile: 'vite.demo.config.ts', preview: { port: 0, strictPort: false } });
  const origin = server.resolvedUrls?.local[0];
  if (!origin) throw new Error('vite preview did not report a URL');
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin);
    await page.waitForURL(/\/video\/BV1dryJsPit1\//);
    await page.waitForSelector('.bpx-player-container #bilibilidry-host', { state: 'attached', timeout: 15000 });
    assert(true, 'landing redirects to the first video and the real player layer mounts in the player');

    await waitPanel(page, 'B 站 AI 总结');
    assert(await page.locator('.right-container-inner > #bilibilidry-card + .video-pod-above-modules').count(), 'panel card sits in the right column, above the danmaku list');
    assert(true, 'the card shows Bilibili\'s own summary before any analysis');
    assert(await markShown(panel(page).locator('header img')), 'the card header shows the pixel towel mark');
    // 页面只在顶部横幅里说一次这是演示，其他地方不再自称“示例”“演示用”
    const selfLabels = await page.evaluate(() => (document.querySelector('.layout') as HTMLElement).innerText.match(/示例|演示用|模拟模型|演示模式/g));
    assert(selfLabels === null, `the page does not label itself as a sample outside the banner (${selfLabels})`);
    await page.locator('[data-guide="analyze"]').waitFor({ timeout: 5000 });
    assert(true, 'a hint points at the card\'s analyse button');

    await panel(page).locator('button', { hasText: '分析这个视频' }).click();
    await waitPanel(page, 'JS 新手常踩的 6 个坑');
    await page.locator('[data-guide="skip"]').waitFor({ timeout: 5000 });
    assert((await page.locator('[data-guide="analyze"]').count()) === 0, 'after the analysis the first hint is gone and the second points at where the skip button appears');
    assert((await page.locator('.bdry-progress div div').count()) >= 10, 'whole-video analysis drew every segment on the progress bar');
    const widths = await page.evaluate(() => {
      const card = document.getElementById('bilibilidry-card')!;
      return { card: card.getBoundingClientRect().width, column: card.parentElement!.getBoundingClientRect().width };
    });
    assert(widths.card <= widths.column, `the card stays inside the right column after analysis (${widths.card} <= ${widths.column})`);
    const status = await page.evaluate(() => {
      const header = document.getElementById('bilibilidry-card')!.shadowRoot!.querySelector('header')!;
      const wrap = header.querySelector<HTMLElement>('span.flex-wrap')!.getBoundingClientRect();
      // 每一项要么整个显示在第一行，要么整个被换到看不见的第二行
      return [...header.querySelectorAll('span.flex-wrap > span')].map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent, shown: r.top < wrap.bottom, whole: r.top >= wrap.bottom || r.right <= wrap.right + 0.5 };
      });
    });
    assert(status.length > 0 && status[0].shown && status.every((s) => s.whole), `the header status shows whole items only (${JSON.stringify(status)})`);
    const baselines = await page.evaluate(() => {
      const header = document.getElementById('bilibilidry-card')!.shadowRoot!.querySelector('header')!;
      // 在文字后面放一个高度为 0 的行内块，它的位置就是这一行字的底边（基线）。
      // tsx 会给有名字的内部函数加上页面里不存在的 __name，所以这里直接对数组逐个处理
      const [name, status] = [header.querySelector('span.items-baseline > span')!, header.querySelector('span.flex-wrap > span')!].map((el) => {
        const probe = document.createElement('i');
        probe.style.cssText = 'display:inline-block;width:0;height:0';
        el.append(probe);
        const y = probe.getBoundingClientRect().top;
        probe.remove();
        return y;
      });
      return { name, status };
    });
    assert(Math.abs(baselines.name - baselines.status) < 0.5, `the product name and the status share one baseline (${JSON.stringify(baselines)})`);
    const tabRows = await page.evaluate(() => {
      const card = document.getElementById('bilibilidry-card')!;
      const nav = card.shadowRoot!.querySelector('nav')!;
      const right = card.getBoundingClientRect().right;
      // 只看标签，右边的“重新分析”是一个只有图标的小按钮
      return [...nav.querySelectorAll('button:not([title])')].map((b) => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent, height: Math.round(r.height), inside: r.right <= right };
      });
    });
    assert(tabRows.every((t) => t.height === tabRows[0].height && t.inside), `the tabs sit on one line inside the card (${JSON.stringify(tabRows)})`);

    await page.waitForFunction(() => (document.getElementById('bilibilidry-host')?.shadowRoot?.textContent ?? '').includes('跳过寒暄'), null, { timeout: 10000 });
    assert(true, 'skip button shows inside the player during the intro filler');

    await panel(page).locator('nav button', { hasText: '问答' }).click();
    await panel(page).locator('button', { hasText: '有没有提到具体的数据或例子' }).click();
    await waitPanel(page, '处引用和字幕对得上');
    assert((await panelText(page)).includes('0.30000000000000004'), 'question answered with line citations');

    await page.locator('.bpx-player-container button[aria-label="网页全屏"]').click();
    await page.waitForFunction(() => getComputedStyle(document.getElementById('bilibilidry-card')!).display === 'none', null, { timeout: 5000 });
    assert(await markShown(page.locator('#bilibilidry-host button[title="打开 BilibiliDry"] img')), 'the player button shows the pixel towel mark');
    await page.locator('#bilibilidry-host button[title="打开 BilibiliDry"]').click({ force: true });
    await page.waitForFunction(() => (document.getElementById('bilibilidry-host')?.shadowRoot?.textContent ?? '').includes('只看这几段'), null, { timeout: 5000 });
    assert(true, 'in web fullscreen the card gives way to a drawer inside the player');
    assert(await markShown(page.locator('#bilibilidry-host header img')), 'the drawer header shows the pixel towel mark');
    await page.locator('#bilibilidry-host button[title="关闭"]').click();
    await page.locator('.bpx-player-container button[aria-label="退出网页全屏"]').click();
    await page.waitForFunction(() => getComputedStyle(document.getElementById('bilibilidry-card')!).display === 'block', null, { timeout: 5000 });

    await page.locator('.next-status button').click();
    await page.waitForFunction(() => document.querySelector('.next-status')?.textContent?.includes('已分析'), null, { timeout: 30000 });
    await panel(page).locator('nav button', { hasText: '知识库' }).click();
    await panel(page).locator('button', { hasText: '问知识库' }).click();
    await panel(page).locator('textarea').fill('哪个视频讲过删掉的分支怎么找回来？');
    await panel(page).locator('textarea').press('Enter');
    await waitPanel(page, '调用了 1 次工具');
    assert((await panelText(page)).includes('《git 后悔药'), 'library agent searched both videos and cited the right one');

    const dash = await context.newPage();
    await dash.goto(new URL('dashboard.html', page.url().replace(/video\/.*$/, '')).href);
    await dash.waitForFunction(() => /2 个视频/.test(document.body.innerText), null, { timeout: 10000 });
    assert(true, 'dashboard lists both videos');
    assert(await dash.evaluate(() => document.querySelector<HTMLImageElement>('header img')!.naturalWidth === 32), 'dashboard header shows the extension icon');
    assert(errors.length === 0, `no page errors (${errors.join('; ')})`);
    console.log('\nDemo E2E passed');
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
