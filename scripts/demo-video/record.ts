import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { gitUndo } from '../../demo/src/content/gitUndo';
import { jsPits } from '../../demo/src/content/jsPits';
import { buildFixture } from '../../eval/fixtures/build';

// 用法：PW_CHROMIUM=... npx tsx scripts/demo-video/record.ts [covers]（先跑 capture-git.ts）
// 按字幕的时间逐帧画出录屏画面（screen.html）并截图，用 ffmpeg 合成在线演示的两期视频和封面，放在 demo/public/media/ 下。
// 逐帧截图，文字清楚，画面和字幕的时间也一一对上。带上 covers 参数时只重新生成封面。
const coversOnly = process.argv[2] === 'covers';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const MEDIA = path.join(ROOT, 'demo/public/media');
const FPS = 10;
const OWNER = '阿柚的代码角落';
const session = JSON.parse(readFileSync(path.join(ROOT, 'demo/recording/git-session.json'), 'utf8')) as Record<string, Array<{ cmd: string; out: string }>>;

const videos = [
  { name: 'js-pits', kind: 'js', file: 'pits.js — 前端踩坑笔记', fixture: jsPits, cover: 'sort', coverText: '<b>JS 新手 <em>6</em> 个坑</b><span>第 4 个我踩了三年</span>' },
  { name: 'git-undo', kind: 'git', file: '终端 — login-page', fixture: gitUndo, cover: 'reflog', coverText: '<b>git <em>后悔药</em></b><span>commit 错了别慌</span>' }
] as const;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
try {
  for (const v of videos) {
    const built = buildFixture(v.fixture);
    const blocks = v.fixture.blocks.map((b) => {
      const span = built.spans.get(b.id)!;
      const scene = v.fixture.scenes[b.id];
      return { id: b.id, start: span.start, end: span.end, scene: scene.scene, code: 'code' in scene ? scene.code : undefined, commands: session[b.id] && v.kind === 'git' ? session[b.id] : undefined };
    });
    const duration = built.video.durationSec;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.addInitScript((s) => ((window as unknown as { __SCRIPT: unknown }).__SCRIPT = s), { kind: v.kind, file: v.file, owner: OWNER, blocks });
    await page.goto(pathToFileURL(path.join(ROOT, 'scripts/demo-video/screen.html')).href);
    await page.evaluate('window.__ready');
    // 封面：讲到某一段、输出已经出来的那一帧，压上一行大字
    const coverSpan = built.spans.get(v.cover)!;
    await page.evaluate(([t, html]) => (window as unknown as { renderCover: (t: number, html: string) => void }).renderCover(t as number, html as string), [coverSpan.end - 1, v.coverText]);
    await page.screenshot({ path: path.join(MEDIA, `${v.name}.jpg`), type: 'jpeg', quality: 85 });
    await page.evaluate(() => document.querySelector('.cover')!.remove());
    if (coversOnly) {
      await page.close();
      continue;
    }
    const frames = mkdtempSync(path.join(tmpdir(), `bdry-${v.name}-`));
    const total = Math.ceil(duration * FPS);
    for (let i = 0; i < total; i++) {
      await page.evaluate((t) => (window as unknown as { renderAt: (t: number) => void }).renderAt(t), i / FPS);
      await page.screenshot({ path: path.join(frames, `${String(i).padStart(5, '0')}.png`) });
    }
    await page.close();
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%05d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(MEDIA, `${v.name}.mp4`)]);
    rmSync(frames, { recursive: true, force: true });
    console.log(`${v.name}: ${duration}s, ${total} frames`);
  }
} finally {
  await browser.close();
}
