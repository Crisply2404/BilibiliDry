import type { Fixture } from '../../../eval/fixtures/types';
import type { DemoBlock } from './jsPits';

/**
 * 在线演示的第二期：同一个 UP 主讲 git 的四个后悔药。终端画面里的命令和输出是在一个临时仓库里
 * 真实跑出来的（scripts/demo-video/capture-git.ts 生成 demo/recording/git-session.json）。
 */
export const gitUndo: Fixture & { scenes: Record<string, DemoBlock & { commands?: string[] }> } = {
  id: 'git-undo',
  title: 'git 后悔药：commit 错了别慌，这 4 招够用',
  blocks: [
    {
      id: 'greet',
      kind: 'water',
      reason: 'smalltalk',
      text: '哈喽大家好，我是阿柚。上期评论区好几个人说，最怕的不是代码写错，是 git 操作错了不敢动。那今天就讲四个最常用的后悔药，我开个终端，边敲边说。'
    },
    {
      id: 'amend',
      kind: 'dry',
      key: true,
      text: '第一招，提交信息写错了，或者漏了一个文件。先把漏的文件 add 进来，然后 git commit 加上 amend，它会把这次的改动合进上一个提交，顺便让你改提交信息。注意啊，已经推到远端的提交别这么改，不然要强制推送，会坑到别人。'
    },
    {
      id: 'soft',
      kind: 'dry',
      key: true,
      text: '第二招，提交得太早了，想撤回来接着改。用 git reset，加上 soft，再加 HEAD 波浪号 1。这个提交没了，但是改动都还在暂存区里，一行代码都不会丢。我们看一下 git status，文件都还在。'
    },
    {
      id: 'restore',
      kind: 'dry',
      text: '第三招，某个文件改乱了，想回到上次提交的样子。git restore 加文件名，这个文件就回去了。这个操作是真的会丢改动的，回车之前想清楚。'
    },
    {
      id: 'story',
      kind: 'water',
      reason: 'offtopic',
      text: '说到丢改动，我实习的时候有一次手滑，把一个下午写的东西 restore 掉了，那天晚上加班重写到十一点，第二天还被组长笑了一个礼拜。'
    },
    {
      id: 'reflog',
      kind: 'dry',
      key: true,
      text: '第四招，也是最救命的，分支删了。git branch 大写 D 把分支删掉以后，提交其实还在，只是没有名字指着它了。用 git reflog 找到那个提交的编号，再 git branch 加分支名加编号，分支就回来了。reflog 默认保留九十天，所以别慌。'
    },
    {
      id: 'outro',
      kind: 'water',
      reason: 'smalltalk',
      text: '好，四招就这些，收藏一下，下次手滑的时候翻出来看。觉得有用的话一键三连，我们下期见。'
    }
  ],
  queries: [],
  scenes: {
    greet: { scene: 'idle' },
    amend: { scene: 'code', commands: ['git log --oneline', 'git add style.css', 'git commit --amend -m "登录页：调整按钮颜色和样式"', 'git log --oneline'] },
    soft: { scene: 'code', commands: ['git reset --soft HEAD~1', 'git status --short', 'git log --oneline'] },
    restore: { scene: 'code', commands: ['git diff --stat', 'git restore app.js', 'git diff --stat'] },
    story: { scene: 'idle' },
    reflog: { scene: 'code', commands: ['git branch -D feature-search', 'git reflog -3', 'git branch feature-search HEAD@{1}', 'git branch'] },
    outro: { scene: 'idle' }
  }
};
