/**
 * Check of the built extension against the real Bilibili site (`npm run e2e:live`):
 *
 *   PW_CHROMIUM=/path/to/chromium npm run e2e:live
 *
 * The other end-to-end tests run on pages that imitate Bilibili's layout, so they keep passing
 * when Bilibili changes its page. This one opens a few real pages, not logged in and without a
 * model key, and checks that every place the extension hooks into is still there: the player
 * container, its progress bar, the right column above the danmaku list, web fullscreen. Run it
 * by hand before a release and whenever something looks off on the real site. It loads each
 * page once, a few seconds apart.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, type Page } from 'playwright-core';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EXT = path.join(ROOT, 'dist-live');
const SHOTS = path.join(ROOT, 'test-results', 'live');

// 公开的普通视频：一个视频页，以及同一个 UP 主投稿列表的播放列表页
const PAGES = [
  { name: 'video page', url: 'https://www.bilibili.com/video/BV19ptCzeEV8/' },
  { name: 'playlist page', url: 'https://www.bilibili.com/list/46405906?bvid=BV19ptCzeEV8' }
];

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`✗ ${msg}`);
  console.log(`✓ ${msg}`);
}

async function check(page: Page, name: string) {
  await page.waitForFunction(() => Boolean(document.querySelector('.bpx-player-container > #bilibilidry-host')), null, { timeout: 30000 });
  assert(true, `${name}: the player layer is inside Bilibili's player container`);
  await page.waitForFunction(() => Boolean(document.querySelector('.bpx-player-progress-schedule-wrap > .bdry-progress')), null, { timeout: 15000 });
  assert(true, `${name}: the segment strip is attached to Bilibili's progress bar`);

  // 视频页上弹幕列表包在 .video-pod-above-modules 里，播放列表页上弹幕列表直接在右栏里
  const above = await page
    .waitForFunction(() => {
      const next = document.getElementById('bilibilidry-card')?.nextElementSibling;
      return next && (next.id === 'danmukuBox' || (next.classList.contains('video-pod-above-modules') && next.querySelector('#danmukuBox'))) ? next.className : false;
    }, null, { timeout: 15000 })
    .catch(async (err) => {
      console.error('card host is followed by:', await page.evaluate(() => document.getElementById('bilibilidry-card')?.nextElementSibling?.outerHTML.slice(0, 200) ?? 'no card host'));
      throw err;
    });
  assert(above, `${name}: the card host is right above the danmaku list`);
  const card = await page.evaluate(() => {
    const host = document.getElementById('bilibilidry-card')!;
    const player = document.querySelector('.bpx-player-container')!.getBoundingClientRect();
    const r = host.getBoundingClientRect();
    return { display: getComputedStyle(host).display, left: r.left, playerRight: player.right, top: r.top, playerTop: player.top, text: (host.shadowRoot?.querySelector('div') as HTMLElement | null)?.innerText ?? '' };
  });
  assert(card.display === 'block' && card.left >= card.playerRight - 1 && Math.abs(card.top - card.playerTop) <= 4, `${name}: the card sits above the danmaku list, beside the player and level with it (${JSON.stringify({ ...card, text: undefined })})`);
  await page.waitForFunction(() => /BilibiliDry/.test((document.getElementById('bilibilidry-card')?.shadowRoot?.querySelector('header') as HTMLElement | null)?.innerText ?? ''), null, { timeout: 15000 });
  const text = await page.evaluate(() => (document.getElementById('bilibilidry-card')!.shadowRoot!.querySelector('div') as HTMLElement).innerText);
  assert(!/获取视频信息失败|无法连接 B 站/.test(text), `${name}: the card read the video from Bilibili's API`);
  // 这里没有登录 B 站：B 站不给 AI 总结，卡片要说清是因为没登录
  await page.waitForFunction(() => ((document.getElementById('bilibilidry-card')!.shadowRoot!.querySelector('div') as HTMLElement).innerText ?? '').includes('登录 B 站后才能看到 B 站的 AI 总结'), null, { timeout: 15000 });
  assert(true, `${name}: logged out, the card says Bilibili's summary needs a login`);
  await page.screenshot({ path: path.join(SHOTS, `${name.replace(/\s+/g, '-')}.png`) });

  // 往下滚出播放器：B 站把播放器缩成右下角的小窗，卡片要留在右栏里，右栏的高度不能变
  const columnHeight = () => page.evaluate(() => Math.round(document.getElementById('bilibilidry-card')!.parentElement!.getBoundingClientRect().height));
  const before = await columnHeight();
  // B 站只在播放时才把播放器缩成小窗；浏览器带着 --mute-audio，不会出声
  await page.evaluate(() => void document.querySelector('video')?.play());
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForFunction(() => document.querySelector('.bpx-player-container')?.getAttribute('data-screen') === 'mini', null, { timeout: 10000 });
  await page.waitForTimeout(2500);
  const scrolled = { display: await page.evaluate(() => getComputedStyle(document.getElementById('bilibilidry-card')!).display), height: await columnHeight() };
  assert(scrolled.display === 'block' && scrolled.height === before, `${name}: scrolled past the player (Bilibili's mini player), the card stays and the right column keeps its height (${JSON.stringify({ ...scrolled, before })})`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector('.bpx-player-container')?.getAttribute('data-screen') !== 'mini', null, { timeout: 10000 });

  // 网页全屏：右栏不在播放器旁边了，卡片让位，播放器里的入口按钮打开抽屉
  await page.locator('.bpx-player-container').hover();
  await page.locator('.bpx-player-ctrl-web').click();
  await page.waitForFunction(() => getComputedStyle(document.getElementById('bilibilidry-card')!).display === 'none', null, { timeout: 10000 });
  await page.locator('#bilibilidry-host button[title="打开 BilibiliDry"]').click({ force: true });
  await page.waitForFunction(() => Boolean(document.getElementById('bilibilidry-host')?.shadowRoot?.querySelector('[data-bdry-drawer] header')), null, { timeout: 10000 });
  assert(true, `${name}: Bilibili's web fullscreen still works with the extension, and the card becomes a drawer in the player`);
  await page.screenshot({ path: path.join(SHOTS, `${name.replace(/\s+/g, '-')}-web-fullscreen.png`) });
  await page.keyboard.press('Escape');
}

async function main() {
  mkdirSync(SHOTS, { recursive: true });
  const userDir = mkdtempSync(path.join(tmpdir(), 'bdry-live-'));
  const ctx = await chromium.launchPersistentContext(userDir, {
    executablePath: process.env.PW_CHROMIUM,
    headless: false,
    viewport: { width: 1440, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--headless=new', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    for (const p of PAGES) {
      const page = await ctx.newPage();
      // 只记扩展自己代码里的错误；B 站页面自己的报错不算
      const ours: string[] = [];
      page.on('pageerror', (e) => {
        if ((e.stack ?? '').includes('chrome-extension://')) ours.push(e.message);
      });
      await page.goto(p.url, { waitUntil: 'domcontentloaded' });
      await check(page, p.name);
      assert(ours.length === 0, `${p.name}: no errors from the extension's code (${ours.join('; ')})`);
      await page.close();
      await new Promise((r) => setTimeout(r, 3000));
    }
    console.log('\nLive check passed');
  } finally {
    await ctx.close();
    rmSync(userDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
