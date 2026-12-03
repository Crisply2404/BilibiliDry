import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

// 用法：DEMO_BASE=/BilibiliDry/ npm run demo:build && PW_CHROMIUM=... npx tsx scripts/promo/demo-gif.ts
// 在在线演示里录一段：卡片里的 B 站总结 → 点“分析这个视频” → 片段画上进度条 → 播到寒暄段出现“跳过”→ 点一下跳过。
// 录成视频后用 ffmpeg 裁出播放器和卡片，转成 README 用的 docs/screenshots/demo.gif
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'docs/screenshots/demo.gif');
const cardText = () => (document.getElementById('bilibilidry-card')?.shadowRoot?.querySelector('div') as HTMLElement | null)?.innerText ?? '';

const server = await preview({ configFile: path.join(ROOT, 'vite.demo.config.ts'), preview: { port: 0, strictPort: false } });
const origin = server.resolvedUrls?.local[0];
if (!origin) throw new Error('vite preview did not report a URL');
const videoDir = mkdtempSync(path.join(tmpdir(), 'bdry-gif-'));
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
let crop: { x: number; y: number; width: number; height: number };
let skipSec = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 }, recordVideo: { dir: videoDir, size: { width: 1440, height: 860 } } });
  const page = await context.newPage();
  // 页面上的两处提示只给第一次来的人看，动图里不要
  await page.addInitScript(() => sessionStorage.setItem('bdry-demo:guides', '["analyze","skip"]'));
  const recordStart = Date.now();
  await page.goto(origin);
  await page.waitForURL(/\/video\/BV1dryJsPit1\//);
  await page.waitForFunction(`(${cardText})().includes('B 站 AI 总结')`, null, { timeout: 30000 });
  await page.evaluate(() => {
    const v = document.querySelector('video')!;
    v.pause();
    v.currentTime = 0;
  });
  // 播放器和右栏卡片合在一起的范围
  crop = await page.evaluate(() => {
    const p = document.querySelector('.bpx-player-container')!.getBoundingClientRect();
    const c = document.getElementById('bilibilidry-card')!.getBoundingClientRect();
    const x = Math.floor(Math.min(p.left, c.left)) - 12;
    const y = Math.floor(Math.min(p.top, c.top)) - 12;
    return { x, y, width: Math.ceil(Math.max(p.right, c.right)) + 12 - x, height: Math.ceil(Math.max(p.bottom, c.bottom)) + 12 - y };
  });
  // 页面加载的那几秒不要，从卡片显示出 B 站总结开始
  skipSec = (Date.now() - recordStart) / 1000;
  await page.waitForTimeout(1500);
  await page.locator('#bilibilidry-card').locator('button', { hasText: '分析这个视频' }).click();
  await page.waitForFunction(`(${cardText})().includes('JS 新手常踩的 6 个坑')`, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => void document.querySelector('video')!.play());
  await page.waitForFunction(() => (document.getElementById('bilibilidry-host')?.shadowRoot?.textContent ?? '').includes('跳过寒暄'), null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('#bilibilidry-host button', { hasText: '跳过' }).first().click({ force: true });
  await page.waitForTimeout(2500);
  await context.close();
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}

const webm = path.join(videoDir, readdirSync(videoDir).find((f) => f.endsWith('.webm'))!);
// 两步：先生成这段视频专用的调色板，再用它转 GIF，颜色不会发灰
const filters = `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y},fps=12,scale=900:-1:flags=lanczos`;
const palette = path.join(videoDir, 'palette.png');
const start = ['-ss', skipSec.toFixed(2)];
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...start, '-i', webm, '-vf', `${filters},palettegen=stats_mode=diff`, palette]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...start, '-i', webm, '-i', palette, '-lavfi', `${filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, OUT]);
rmSync(videoDir, { recursive: true, force: true });
console.log(`saved ${OUT}`);
