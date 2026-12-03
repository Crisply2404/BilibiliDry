import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gitUndo } from '../../demo/src/content/gitUndo';

// 用法：npx tsx scripts/demo-video/capture-git.ts
// 在一个临时仓库里按第二期视频的顺序真实执行每条 git 命令，把命令和输出存到 demo/recording/git-session.json，
// 录屏时终端画面照着它一条条显示。作者和时间固定，所以每次跑出来的提交编号都一样。
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'demo/recording/git-session.json');
const dir = mkdtempSync(path.join(tmpdir(), 'bdry-git-'));
const env = { ...process.env, GIT_AUTHOR_NAME: 'ayou', GIT_AUTHOR_EMAIL: 'ayou@example.com', GIT_COMMITTER_NAME: 'ayou', GIT_COMMITTER_EMAIL: 'ayou@example.com', GIT_AUTHOR_DATE: '2026-11-20T21:00:00+08:00', GIT_COMMITTER_DATE: '2026-11-20T21:00:00+08:00', LANG: 'C.UTF-8' };
const GIT = ['-c', 'color.ui=false', '-c', 'core.quotepath=false', '-c', 'init.defaultBranch=main', '-c', 'advice.detachedHead=false'];

function sh(cmd: string): string {
  const args = cmd.match(/"[^"]*"|\S+/g)!.map((a) => a.replace(/^"|"$/g, ''));
  if (args[0] !== 'git') throw new Error(`只执行 git 命令：${cmd}`);
  return execFileSync('git', [...GIT, ...args.slice(1)], { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
}
const write = (file: string, text: string) => writeFileSync(path.join(dir, file), text);

try {
  // 准备：一个登录页的小项目，两次提交；最后一次提交漏了 style.css
  sh('git init -q');
  write('index.html', '<form id="login"></form>\n');
  write('app.js', "document.querySelector('#login').addEventListener('submit', login)\n");
  sh('git add index.html app.js');
  sh('git commit -q -m "登录页：表单和提交"');
  write('style.css', 'button { background: #fb7299; }\n');
  write('index.html', '<form id="login"><button>登录</button></form>\n');
  sh('git add index.html');
  sh('git commit -q -m "登录页：调整按钮颜色"');

  const prepare: Record<string, () => void> = {
    // 撤回提交之后重新提交一次，再把 app.js 改乱
    restore: () => {
      sh('git commit -q -m "登录页：调整按钮颜色和样式"');
      write('app.js', "document.querySelector('#login').addEventListener('submit', () => { /* 改乱了 */ })\nconsole.log('debug')\n");
    },
    // 在 feature-search 分支上做一次提交，切回 main
    reflog: () => {
      sh('git switch -q -c feature-search');
      write('search.js', 'export function search(q) { return q.trim() }\n');
      sh('git add search.js');
      sh('git commit -q -m "搜索：先做输入清理"');
      sh('git switch -q main');
    }
  };

  const session: Record<string, Array<{ cmd: string; out: string }>> = {};
  for (const block of gitUndo.blocks) {
    const commands = gitUndo.scenes[block.id]?.commands;
    if (!commands) continue;
    prepare[block.id]?.();
    session[block.id] = commands.map((cmd) => ({ cmd, out: sh(cmd) }));
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(session, null, 2)}\n`);
  console.log(JSON.stringify(session, null, 2));
} finally {
  rmSync(dir, { recursive: true, force: true });
}
