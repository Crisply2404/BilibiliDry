/**
 * End-to-end test of the built extension (`npm run build` first):
 *
 *   PW_CHROMIUM=/path/to/chromium npm run e2e
 *
 * Bilibili's page and APIs are served from fixtures via request routing (the page imitates the
 * "bpx" player's DOM, with a real video file), and the model is a local mock, so the run is
 * hermetic. It walks the real paths: service worker boot, settings, Bilibili's AI summary
 * without a key in the right-column card, whole-video analysis streamed into the card and onto
 * the progress bar, the in-player skip button, a question with a line citation (typing must not
 * reach Bilibili's shortcuts), the toolbar toggle, the drawer when the right column is gone, the
 * library agent, the dashboard and Markdown export.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, type Locator, type Page } from 'playwright-core';
import { buildFixture, FIXTURES } from '../eval/fixtures/build';
import { startMockLlm } from './mockLlm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const SHOTS = path.join(ROOT, 'test-results', 'e2e');
const BVID = 'BV1e2e4y1Tst';
const CID = 4242;

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`✗ ${msg}`);
  console.log(`✓ ${msg}`);
}

const shadowText = (page: Page) => page.evaluate(() => document.getElementById('bilibilidry-host')?.shadowRoot?.textContent ?? '');
/** 产品标志的小毛巾图片已经读出来，并且按原大 16 像素显示 */
const markShown = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth === 16 && el.getBoundingClientRect().width === 16);

async function waitFor(page: Page, fn: () => boolean | Promise<boolean>, what: string, timeout = 20000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await fn()) return;
    await page.waitForTimeout(200);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function main() {
  mkdirSync(SHOTS, { recursive: true });
  const built = buildFixture(FIXTURES[0]);
  const mock = await startMockLlm();
  const userDir = mkdtempSync(path.join(tmpdir(), 'bdry-e2e-'));
  const ctx = await chromium.launchPersistentContext(userDir, {
    executablePath: process.env.PW_CHROMIUM,
    headless: false,
    viewport: { width: 1360, height: 820 },
    args: [`--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`, '--headless=new', '--no-first-run', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker', { timeout: 15000 }));
    const extId = new URL(sw.url()).host;
    assert(extId.length > 10, `service worker booted (${extId})`);

    const lines = built.lines;
    const media = readFileSync(path.join(ROOT, 'demo/public/media/agent-intro.mp4'));
    await ctx.route('https://www.bilibili.com/video/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html><body style="margin:0;background:#fff"><div id="app" data-server-rendered="true" style="display:flex;gap:24px">
          <div class="left-container" style="padding-top:96px">
            <div id="bilibili-player" style="width:900px;height:506px">
            <div class="bpx-player-container" data-screen="normal" style="position:relative;width:900px;height:506px;background:#000">
              <video src="https://media.e2e.test/agent-intro.mp4" muted style="width:900px;height:506px"></video>
              <div class="bpx-player-progress-wrap" style="position:absolute;left:12px;right:12px;bottom:70px;height:16px">
                <div class="bpx-player-progress"><div class="bpx-player-progress-schedule-wrap" style="position:relative;height:4px;background:rgba(255,255,255,.3)"></div></div>
              </div>
            </div>
            </div>
          </div>
          <div class="right-container" style="width:350px;pointer-events:none">
            <div class="right-container-inner">
              <div class="up-panel-container" style="height:96px;pointer-events:all">UP</div>
              <div class="video-pod-above-modules"><div id="danmukuBox" class="danmaku-box">弹幕列表</div></div>
            </div>
          </div>
          </div>
          <script>
            window.__keys = 0;
            document.addEventListener('keydown', () => window.__keys++);
            // Stand-in for Vue's hydration: it fails if anything foreign got into the server-rendered markup first.
            setTimeout(() => {
              const app = document.getElementById('app');
              window.__hydrationClean = !app.querySelector('#bilibilidry-card, #bilibilidry-host, .bdry-progress');
              app.removeAttribute('data-server-rendered');
            }, 2500);
          </script>
          </body></html>`
      })
    );
    // 播放列表页照真实页面的结构：左边 #bilibili-player 里是播放器，右栏依次是 UP 主、弹幕列表、视频列表
    await ctx.route('https://www.bilibili.com/list/**', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#fff"><div id="app">
          <div id="mirror-vdcon" class="playlist-container" style="display:flex;gap:30px;padding-top:96px">
            <div class="playlist-container--left">
              <div id="playerWrap" class="player-wrap"><div id="bilibili-player">
                <div class="bpx-player-container" data-screen="normal" style="position:relative;width:900px;height:506px;background:#000">
                  <video src="https://media.e2e.test/agent-intro.mp4" muted style="width:900px;height:506px"></video>
                  <div class="bpx-player-progress-wrap" style="position:absolute;left:12px;right:12px;bottom:70px;height:16px">
                    <div class="bpx-player-progress"><div class="bpx-player-progress-schedule-wrap" style="position:relative;height:4px;background:rgba(255,255,255,.3)"></div></div>
                  </div>
                </div>
              </div></div>
            </div>
            <div class="playlist-container--right" style="width:350px;margin-top:-96px">
              <div class="up-panel-container" style="height:96px">UP</div>
              <div id="danmukuBox" class="danmaku-box">弹幕列表</div>
              <div class="action-list-container">稍后再看列表</div>
            </div>
          </div>
          </div></body></html>`
      })
    );
    await ctx.route('https://media.e2e.test/**', (r) => r.fulfill({ contentType: 'video/mp4', body: media }));
    await ctx.route('https://api.bilibili.com/x/web-interface/view?**', (r) =>
      r.fulfill({ json: { code: 0, data: { bvid: BVID, aid: 42, cid: CID, title: built.video.title, duration: built.video.durationSec, owner: { name: '测试UP', mid: 7 }, pages: [{ cid: CID, page: 1, part: 'P1', duration: built.video.durationSec }] } } })
    );
    await ctx.route('https://api.bilibili.com/x/web-interface/nav**', (r) =>
      r.fulfill({ json: { code: -101, data: { wbi_img: { img_url: 'https://i0.hdslb.com/bfs/wbi/7cd084941338484aae1ad9425b84077c.png', sub_url: 'https://i0.hdslb.com/bfs/wbi/4932caff0ff746eab6f01bf08b70ac45.png' } } } })
    );
    await ctx.route('https://api.bilibili.com/x/web-interface/view/conclusion/get**', (r) =>
      r.fulfill({
        json: {
          code: 0,
          data: {
            code: 0,
            model_result: {
              summary: 'B站官方总结：Agent 等于大模型加循环加工具。',
              outline: [{ title: 'Agent 的定义', timestamp: 20, part_outline: [{ timestamp: 25, content: '大模型、循环、工具' }] }],
              subtitle: [{ part_subtitle: lines.map((l) => ({ start_timestamp: l.from, end_timestamp: l.to, content: l.text })) }]
            }
          }
        }
      })
    );

    // Settings, written the way the options page stores them.
    const optionsUrl = `chrome-extension://${extId}/options.html`;
    await new Promise((r) => setTimeout(r, 1500));
    const welcomePage = ctx.pages().find((p) => p.url().startsWith(`${optionsUrl}?welcome=1`));
    assert(welcomePage, 'first install opens the settings page with the welcome steps');
    await welcomePage.waitForSelector('text=装好了，接下来这样用');
    assert(await welcomePage.locator('text=BilibiliDry 卡片').count(), 'the welcome steps say where the card is');
    assert(
      (await welcomePage.locator('details[open]', { hasText: '还没有 Key？这样拿到' }).count()) === 1 && (await welcomePage.locator('a[href="https://platform.deepseek.com/api_keys"]', { hasText: 'API Keys' }).count()) === 1,
      'without a key, the settings page opens the steps for getting a DeepSeek key'
    );
    assert((await welcomePage.locator('text=未验证').count()) === 0, 'DeepSeek, the evaluated provider, is not marked unverified');
    assert((await welcomePage.locator('label', { hasText: '播放后自动分析' }).locator('button[role=switch]').getAttribute('aria-checked')) === 'false', 'automatic analysis is off on a fresh install');
    await welcomePage.locator('button', { hasText: '通义千问' }).click();
    assert((await welcomePage.locator('text=未验证').count()) === 1, 'a provider that was never evaluated is marked unverified');
    const ext = await ctx.newPage();
    await ext.goto(optionsUrl);
    await ext.waitForSelector('text=模型服务');
    const feedback = await ext.locator('a', { hasText: '反馈问题' }).getAttribute('href');
    assert(feedback?.includes('/issues/new?template=bug.yml&version='), `the settings page links to the bug template with the version (${feedback})`);
    await ext.evaluate((baseUrl) => chrome.storage.local.set({ 'settings.v1': { provider: 'custom', baseUrl, apiKey: 'test-key', model: 'mock', reasoning: 'off', developerMode: true, showOnProgress: true, autoAnalyze: true, autoAnalyzeDailyLimit: 30 } }), mock.baseUrl);
    // 先当作今天已经自动分析了 30 个视频，到了每天上限
    const today = new Date().toLocaleDateString('sv');
    await ext.evaluate((day) => chrome.storage.local.set({ 'spend.v1': { [day]: { usd: 0, pricedCalls: 0, unpricedCalls: 0, promptTokens: 0, completionTokens: 0, autoAnalyses: 30 } } }), today);

    const page = await ctx.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto(`https://www.bilibili.com/video/${BVID}`);
    await waitFor(page, async () => (await page.locator('.bpx-player-container #bilibilidry-host').count()) > 0, 'player layer host');
    assert(await page.evaluate(() => (window as unknown as { __hydrationClean?: boolean }).__hydrationClean === true), 'nothing is inserted before the page finishes hydrating');
    assert(true, 'player layer mounted inside the player container');
    await waitFor(page, async () => (await page.locator('.bdry-progress div div').count()) > 0, 'outline marks on the progress bar');
    assert(true, 'without analysis the progress bar shows the official outline marks');

    // The panel card in the right column; Playwright locators pierce its shadow root.
    const panel = page.locator('#bilibilidry-card');
    await panel.locator('h4', { hasText: 'B 站 AI 总结' }).waitFor({ timeout: 15000 });
    assert(await page.locator('.right-container-inner > #bilibilidry-card + .video-pod-above-modules').count(), 'panel card sits in the right column, above the danmaku list');
    assert(await panel.locator('text=B站官方总结').count(), 'the card shows Bilibili\'s own summary');
    const [cardBox, playerBox] = await Promise.all([panel.boundingBox(), page.locator('.bpx-player-container').boundingBox()]);
    assert(cardBox && playerBox && Math.abs(cardBox.y - playerBox.y) <= 2 && Math.abs(cardBox.height - playerBox.height) <= 2, 'the card is level with the player and as tall');
    assert(await markShown(panel.locator('header img')), 'the card header shows the pixel towel mark');

    // 今天自动分析的次数到了上限：播放满 10 秒也不自动分析，卡片里说明原因，手动按钮还在
    await page.evaluate(() => void document.querySelector('video')!.play());
    await panel.locator('text=到了设置里的每天上限').waitFor({ timeout: 20000 });
    assert(mock.calls.filter((c) => c === 'analysis').length === 0 && (await panel.locator('button', { hasText: '分析这个视频' }).count()) === 1, 'at the daily limit, playback does not start an analysis and the card says why');
    await ext.evaluate(() => chrome.storage.local.remove('spend.v1'));
    await page.reload();
    await panel.locator('h4', { hasText: 'B 站 AI 总结' }).waitFor({ timeout: 15000 });

    // 自动分析：播放不满 10 秒不分析，播放满 10 秒后自动开始。
    await page.evaluate(() => void document.querySelector('video')!.play());
    await page.waitForTimeout(5000);
    assert(mock.calls.filter((c) => c === 'analysis').length === 0, 'no automatic analysis before 10 seconds of playback');
    await panel.locator('text=这是一期讲 Agent 基础的视频').waitFor({ timeout: 30000 });
    await page.evaluate(() => document.querySelector('video')!.pause());
    assert(await panel.locator('text=只看这几段').count(), 'whole-video analysis finished: TL;DR and highlights in the card');
    assert(mock.calls.filter((c) => c === 'analysis').length === 1, 'one model call for the whole video');
    await panel.locator('nav button:has-text("片段")').click();
    await panel.locator('text=粉色越深越重要').waitFor({ timeout: 5000 });
    assert((await panel.locator('li .chip', { hasText: '重点' }).count()) >= 1 && (await panel.locator('li .chip', { hasText: '寒暄' }).count()) >= 1, 'segment list labels highlights and filler in words');
    assert(!(await panel.innerText()).includes('●'), 'segment list has no unexplained importance dots');
    const waterBefore = await panel.locator('li .chip', { hasText: '无新信息' }).count();
    const lastRow = panel.locator('li').filter({ has: page.locator('button', { hasText: '可以跳过' }) }).last();
    await lastRow.hover();
    await lastRow.locator('button', { hasText: '可以跳过' }).click();
    await panel.locator('text=你改过').waitFor({ timeout: 5000 });
    assert((await panel.locator('li .chip', { hasText: '无新信息' }).count()) === waterBefore + 1, 'a segment can be corrected from the list, and the correction is kept');
    const [srt] = await Promise.all([page.waitForEvent('download'), panel.locator('button[title="导出字幕（SRT）"]').click()]);
    const srtText = readFileSync((await srt.path())!, 'utf8');
    assert(srt.suggestedFilename().endsWith('.srt') && srtText.startsWith('1\n00:00:') && srtText.includes(lines[0].text), 'the card exports the subtitles as an SRT file');

    await waitFor(page, async () => (await page.locator('.bdry-progress div div').count()) >= 3, 'segments on the progress bar');
    assert(true, 'segments drawn on Bilibili\'s progress bar');
    await page.evaluate(() => {
      const v = document.querySelector('video')!;
      v.currentTime = 1;
      void v.play();
    });
    await waitFor(page, async () => (await shadowText(page)).includes('跳过寒暄'), 'skip button during the intro filler');
    await page.locator('#bilibilidry-host button', { hasText: '跳过' }).click();
    await waitFor(page, async () => (await page.evaluate(() => document.querySelector('video')!.currentTime)) > lines[4].from, 'jump past the filler');
    assert(true, 'in-player skip button jumps past filler');
    await page.screenshot({ path: path.join(SHOTS, 'player-and-card.png') });

    await panel.locator('nav button:has-text("问答")').click();
    const keysBefore = await page.evaluate(() => (window as unknown as { __keys: number }).__keys);
    await panel.locator('textarea').pressSequentially('ReAct 是什么？');
    assert((await page.evaluate(() => (window as unknown as { __keys: number }).__keys)) === keysBefore, 'typing in the card does not reach the page\'s keyboard shortcuts');
    await panel.locator('textarea').press('Enter');
    await panel.locator('text=处引用和字幕对得上').waitFor({ timeout: 20000 });
    assert(await panel.locator('text=ReAct 就是推理加行动').count(), 'question answered from the full transcript');
    assert(await panel.locator('button.ts').count(), 'the [L…] citation renders as a time button');

    // The toolbar button: the service worker sends TOGGLE_PANEL to the tab.
    const tabId = await ext.evaluate(async (bvid) => (await chrome.tabs.query({ url: `https://www.bilibili.com/video/${bvid}*` }))[0]?.id, BVID);
    const toggle = () => ext.evaluate((id) => chrome.tabs.sendMessage(id!, { type: 'TOGGLE_PANEL' }), tabId);
    await toggle();
    await waitFor(page, async () => (await panel.locator('nav').count()) === 0, 'card collapsed to its header');
    await toggle();
    await waitFor(page, async () => (await panel.locator('nav').count()) === 1, 'card expanded again');
    assert(true, 'the toolbar button collapses and expands the card');

    // 往下滚出播放器时 B 站把播放器缩成右下角的小窗，#bilibili-player 还占着原来的位置：卡片要留在右栏里，右栏不能跳
    const columnBefore = await page.evaluate(() => document.querySelector('.right-container-inner')!.getBoundingClientRect().height);
    await page.evaluate(() => {
      const p = document.querySelector<HTMLElement>('.bpx-player-container')!;
      p.setAttribute('data-screen', 'mini');
      p.style.cssText = 'position:fixed;right:20px;bottom:20px;width:320px;height:180px;background:#000;z-index:10';
    });
    await page.waitForTimeout(2500);
    const mini = await page.evaluate(() => ({ display: getComputedStyle(document.getElementById('bilibilidry-card')!).display, column: document.querySelector('.right-container-inner')!.getBoundingClientRect().height }));
    assert(mini.display === 'block' && mini.column === columnBefore, `with Bilibili's mini player the card stays in the right column and the column keeps its height (${JSON.stringify({ ...mini, columnBefore })})`);
    await page.evaluate(() => {
      const p = document.querySelector<HTMLElement>('.bpx-player-container')!;
      p.setAttribute('data-screen', 'normal');
      p.style.cssText = 'position:relative;width:900px;height:506px;background:#000';
    });

    // Web fullscreen: no right column, so the panel becomes a drawer inside the player.
    // Bilibili's web fullscreen lays the player over the whole window.
    await page.evaluate(() => {
      const p = document.querySelector<HTMLElement>('.bpx-player-container')!;
      p.setAttribute('data-screen', 'web');
      p.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;background:#000;z-index:10';
    });
    await waitFor(page, async () => (await page.evaluate(() => getComputedStyle(document.getElementById('bilibilidry-card')!).display)) === 'none', 'card hidden in web fullscreen');
    assert(await markShown(page.locator('#bilibilidry-host button[title="打开 BilibiliDry"] img')), 'the player button shows the pixel towel mark');
    await page.locator('#bilibilidry-host button[title="打开 BilibiliDry"]').click({ force: true });
    const drawer = page.locator('#bilibilidry-host');
    assert(await markShown(drawer.locator('header img')), 'the drawer header shows the pixel towel mark');
    const [drawerBox, barBox] = await Promise.all([drawer.locator('[data-bdry-drawer]').boundingBox(), page.locator('.bpx-player-progress-schedule-wrap').boundingBox()]);
    assert(drawerBox && barBox && drawerBox.y + drawerBox.height < barBox.y - 7, 'the drawer stops above the progress bar and our strip');
    await drawer.locator('nav button:has-text("知识库")').click();
    await drawer.locator('button:has-text("问知识库")').click();
    await drawer.locator('textarea').fill('哪个视频讲过 ReAct？');
    await drawer.locator('textarea').press('Enter');
    await drawer.locator('text=调用了 1 次工具').waitFor({ timeout: 20000 });
    assert(await drawer.locator(`text=知识库里《大模型 Agent 入门》讲过`).count(), 'in the drawer: library agent searched, then answered with a cross-video citation');
    await page.screenshot({ path: path.join(SHOTS, 'drawer-library.png') });

    // 稍后再看、收藏夹、合集用的播放列表页：当前视频在 ?bvid= 里，右栏是 .playlist-container--right
    const list = await ctx.newPage();
    await list.goto(`https://www.bilibili.com/list/watchlater?oid=42&bvid=${BVID}`);
    await waitFor(list, async () => (await list.locator('.playlist-container--right > #bilibilidry-card + #danmukuBox').count()) > 0, 'card in the playlist page');
    await list.locator('#bilibilidry-card').locator('text=只看这几段').waitFor({ timeout: 15000 });
    assert(true, 'the playlist player (watch later) shows the card above the danmaku list, with the analysis');
    await waitFor(list, async () => (await list.locator('.bpx-player-container .bdry-progress div div').count()) >= 3, 'segments on the playlist page progress bar');
    assert(true, 'the playlist player draws the segments on its progress bar');
    await list.close();

    await ext.reload();
    await ext.waitForSelector('text=花了多少钱');
    const spendText = await ext.locator('section', { hasText: '花了多少钱' }).innerText();
    assert(spendText.includes('今天自动分析了 1 个视频，每天上限 30 个') && /今天：\$0\.00，调用模型 [3-9] 次（其中 [3-9] 次用的模型不知道价格/.test(spendText), `the settings page counts today's model calls and automatic analyses (${spendText.replace(/\n/g, ' | ')})`);

    const dash = await ctx.newPage();
    await dash.goto(`chrome-extension://${extId}/dashboard.html`);
    await dash.waitForSelector(`text=${built.video.title.slice(0, 10)}`, { timeout: 10000 });
    assert(await dash.evaluate(() => document.querySelector<HTMLImageElement>('header img')!.naturalWidth === 32), 'dashboard header shows the extension icon');

    await dash.click(`text=${built.video.title.slice(0, 10)}`);
    await dash.waitForSelector('text=全部片段');
    await dash.click('main nav >> text=调用记录');
    await dash.waitForSelector('text=次调用', { timeout: 10000 });
    assert(true, 'dashboard shows the video, its segments and call records');
    const md = await dash.evaluate((id) => chrome.runtime.sendMessage({ type: 'EXPORT_MARKDOWN', videoId: id }), `${BVID}_${CID}`);
    assert(md.ok && md.data.includes('## 章节') && md.data.includes(`https://www.bilibili.com/video/${BVID}?t=`), 'markdown export has chapters and timestamp links');

    // 备份整个知识库，清空，再从备份导入
    await dash.evaluate(() => (location.hash = ''));
    await dash.locator('button', { hasText: '备份' }).waitFor();
    const [backupFile] = await Promise.all([dash.waitForEvent('download'), dash.locator('button', { hasText: '备份' }).click()]);
    const backupPath = (await backupFile.path())!;
    const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
    const saved = backup.videos.find((v: { video: { videoId: string } }) => v.video.videoId === `${BVID}_${CID}`);
    assert(
      backupFile.suggestedFilename().endsWith('.json') && saved?.captions?.length === lines.length && saved.segments.some((s: { corrected?: boolean }) => s.corrected) && saved.chat.length >= 2 && backup.libraryChat.length >= 2,
      'the library backup holds the video, its subtitles, the corrected segment and both chats'
    );
    await ext.evaluate(() => chrome.runtime.sendMessage({ type: 'CLEAR_ALL' }));
    await dash.locator('text=知识库还是空的').waitFor({ timeout: 10000 });
    await dash.locator('input[type=file]').setInputFiles(backupPath);
    await dash.locator('text=导入了 1 个视频').waitFor({ timeout: 10000 });
    await dash.waitForSelector(`text=${built.video.title.slice(0, 10)}`, { timeout: 10000 });
    await dash.locator('input[type=file]').setInputFiles(backupPath);
    await dash.locator('text=导入了 0 个视频，1 个本机已经有了，保留本机的').waitFor({ timeout: 10000 });
    await dash.click(`text=${built.video.title.slice(0, 10)}`);
    await dash.waitForSelector('text=全部片段');
    assert(await dash.locator('text=你改过').count(), 'the imported video keeps its segments and the correction');
    assert(true, 'a cleared library comes back from the backup, and importing it again adds nothing');
    assert(pageErrors.length === 0, `no page errors (${pageErrors.join('; ')})`);
    console.log('\nE2E passed');
  } finally {
    await ctx.close();
    mock.server.close();
    rmSync(userDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
