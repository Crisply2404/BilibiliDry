import { buildFixture, type BuiltFixture } from '../../eval/fixtures/build';
import { formatTime } from '../../src/core/transcript/captions';
import type { CaptionLine } from '../../src/core/types';
import { gitUndo } from './content/gitUndo';
import { jsPits } from './content/jsPits';

/**
 * What the scripted model "writes" for one block of the video. Everything here is prepared by
 * hand from the block's own words; the extension still streams it onto the progress bar, checks
 * the citations and picks the highlights the way it does with a real model.
 */
export interface BlockNote {
  title: string;
  summary: string;
  keyPoints?: string[];
  importance: number;
}

/**
 * A prepared answer to a question about one video. `answer` may cite `{blockId}`, which becomes
 * a `[La-Lb]` citation of that block's caption lines.
 */
export interface PreparedAnswer {
  match: RegExp;
  answer: string;
}

export interface Uploader {
  name: string;
  fans: string;
  sign: string;
}

export interface DemoVideo {
  bvid: string;
  aid: number;
  cid: number;
  owner: string;
  media: string;
  cover: string;
  built: BuiltFixture;
  notes: Record<string, BlockNote>;
  /** What Bilibili's own AI summary says about the video (shown without a key). */
  official: string;
  digest: { tldr: string; takeaways: string[]; chapters: Array<{ block: string; title: string; summary: string }> };
  answers: PreparedAnswer[];
  /** The rest of a video page: numbers under the title, description, tags, the danmaku list. */
  page: { views: string; danmakuCount: number; date: string; desc: string; tags: string[]; danmaku: Array<{ time: number; text: string; sent: string }> };
}

export const UPLOADER: Uploader = { name: '阿柚的代码角落', fans: '3.4万粉丝', sign: '写点前端，踩过的坑都在这儿' };

/** Where a block starts, as m:ss, for the description's timestamps and the danmaku. */
const at = (built: BuiltFixture, block: string) => formatTime(built.spans.get(block)!.start);
const sec = (built: BuiltFixture, block: string, offset = 2) => Math.round(built.spans.get(block)!.start + offset);

const jsBuilt = buildFixture(jsPits);
const gitBuilt = buildFixture(gitUndo);

export const DEMO_VIDEOS: DemoVideo[] = [
  {
    bvid: 'BV1dryJsPit1',
    aid: 9001,
    cid: 90011,
    owner: UPLOADER.name,
    media: 'media/js-pits.mp4',
    cover: 'media/js-pits.jpg',
    built: jsBuilt,
    official: 'UP 主讲解 JavaScript 新手常见的六个问题：0.1+0.2 的精度、== 与 === 的区别、typeof null、sort 默认排序、map 配合 parseInt，以及循环中 var 的作用域，并给出对应的正确写法。',
    notes: {
      greet: { title: '开场寒暄', summary: '阿柚打招呼，说这期是应评论区的要求，讲新手最容易踩的六个坑。', importance: 1 },
      float: {
        title: '0.1 + 0.2 不等于 0.3',
        summary: '0.1 加 0.2 的结果是 0.30000000000000004；所有用二进制存小数的语言都这样。比较小数要看差是否小于 Number.EPSILON，算钱就换成分，全部用整数。',
        keyPoints: ['不是 JS 独有的问题', '比较小数别直接用等号'],
        importance: 5
      },
      equal: {
        title: '永远用三个等号',
        summary: "两个等号会先转换类型再比较：空字符串 == 0、'0' == false 都是 true。三个等号不转换类型，类型不一样直接是 false。",
        importance: 4
      },
      ad: { title: '随手卡片广告', summary: '插播赞助商随手卡片：记代码片段的笔记工具，新用户前三个月免费，链接在评论区置顶。', importance: 1 },
      typeof: { title: 'typeof null 是 object', summary: 'typeof null 得到 object，这是 JS 第一个版本留下来的老问题，一直没改；判断 null 直接用 === null。', importance: 4 },
      sort: {
        title: 'sort 默认按字符串排',
        summary: '[10, 9, 1].sort() 排出来是 [1, 10, 9]：sort 默认把元素转成字符串逐个字符比较。要传比较函数，a - b 从小到大，b - a 从大到小。阿柚写排行榜时分数一过十就乱了。',
        keyPoints: ['这是阿柚踩了三年的坑'],
        importance: 5
      },
      'sort-again': { title: '重复：sort 要传比较函数', summary: '把“sort 要传比较函数”又说了一遍。', importance: 1 },
      parseint: {
        title: 'map 加 parseInt 出 NaN',
        summary: "['1', '2', '3'].map(parseInt) 得到 [1, NaN, NaN]：map 给回调传了下标，parseInt 把它当成进制。改用 map(Number)，或者写箭头函数只传元素。",
        importance: 5
      },
      interview: { title: '面试找楼的经历', summary: '阿柚讲去年面试时在园区绕了二十分钟才找到楼，和内容无关。', importance: 1 },
      'var-loop': {
        title: '循环里的 var 打印三个 3',
        summary: 'for 循环用 var 声明 i，setTimeout 打印出三个 3，因为 var 没有块级作用域，回调拿到的是同一个 i；换成 let，打印 0、1、2。',
        importance: 5
      },
      outro: { title: '结尾求三连', summary: '求一键三连，预告下期讲 git 的后悔药。', importance: 1 }
    },
    digest: {
      tldr: 'JS 新手常踩的 6 个坑：浮点数精度、两个等号、typeof null、sort 默认按字符串排、map 加 parseInt、循环里的 var。',
      takeaways: [
        '0.1 + 0.2 不等于 0.3，比较小数看差值，算钱用整数',
        '永远用三个等号，两个等号会偷偷转换类型',
        'typeof null 是 object，判断 null 用 === null',
        'sort 一定要传比较函数，不然按字符串排',
        "map(parseInt) 会把下标当进制，改用 map(Number)",
        '循环里用 let，不用 var'
      ],
      chapters: [
        { block: 'float', title: '浮点数和等号', summary: '0.1 + 0.2，两个等号和三个等号' },
        { block: 'typeof', title: 'typeof 和 sort', summary: 'typeof null，sort 的默认排序' },
        { block: 'parseint', title: 'map 和 parseInt', summary: '为什么出 NaN' },
        { block: 'var-loop', title: '循环里的 var', summary: 'var 和 let 的作用域' }
      ]
    },
    answers: [
      {
        match: /数据|数字|例子|举例/,
        answer:
          "举了几个能直接跑出结果的例子：\n\n- 0.1 + 0.2 的结果是 0.30000000000000004 {float}\n- 空字符串 == 0、'0' == false 都是 true {equal}\n- [10, 9, 1].sort() 排出来是 [1, 10, 9] {sort}\n- ['1', '2', '3'].map(parseInt) 得到 [1, NaN, NaN] {parseint}\n- 循环里用 var，setTimeout 打印出三个 3 {var-loop}"
      },
      {
        match: /sort|排序|排行/i,
        answer: 'sort 默认会把每个元素转成字符串，再一个字符一个字符地比，所以 [10, 9, 1].sort() 得到 [1, 10, 9] {sort}。要传比较函数：(a, b) => a - b 从小到大，(a, b) => b - a 从大到小 {sort}。后面还有一段把这点又说了一遍，可以跳过 {sort-again}。'
      },
      {
        match: /parseInt|NaN/i,
        answer: "map 会给回调传三个参数：元素、下标和整个数组，parseInt 正好把第二个参数当成进制，所以 ['1', '2', '3'].map(parseInt) 得到 [1, NaN, NaN] {parseint}。改成 map(Number)，或者写成 (s) => parseInt(s) 只传元素 {parseint}。"
      },
      {
        match: /0\.1|小数|浮点|精度|算钱/,
        answer: '0.1 + 0.2 的结果是 0.30000000000000004 {float}。所有用二进制存小数的语言都这样；比较两个小数看差是否小于 Number.EPSILON，算钱就全部换成分，用整数算 {float}。'
      },
      {
        match: /==|等号|类型转换/,
        answer: "两个等号会先转换类型再比较，空字符串 == 0、'0' == false 都是 true {equal}。UP 主的建议是永远用三个等号，类型不一样直接是 false {equal}。"
      },
      {
        match: /var|let|setTimeout|作用域|循环/i,
        answer: 'var 没有块级作用域，循环里三个 setTimeout 回调拿到的是同一个 i，执行时循环已经结束，所以打印三个 3 {var-loop}。换成 let，每一轮都有自己的 i，打印 0、1、2 {var-loop}。'
      },
      {
        match: /typeof|null/i,
        answer: 'typeof null 的结果是 object，这是 JS 第一个版本留下来的老问题，为了不搞坏已有的网页一直没改；判断 null 直接写 === null {typeof}。'
      },
      {
        match: /赞助|广告|随手卡片/,
        answer: '赞助商是随手卡片，一个记笔记的小工具：看到有用的代码片段按快捷键存成卡片，可以按标签找回来；新用户前三个月免费，链接在评论区置顶 {ad}。这一段是广告，可以跳过。'
      }
    ],
    page: {
      views: '2.3万',
      danmakuCount: 412,
      date: '2026-11-20 21:05',
      desc: `评论区点名要的新手踩坑合集。\n${at(jsBuilt, 'float')} 0.1 + 0.2\n${at(jsBuilt, 'equal')} 两个等号和三个等号\n${at(jsBuilt, 'typeof')} typeof null\n${at(jsBuilt, 'sort')} sort 默认排序\n${at(jsBuilt, 'parseint')} map + parseInt\n${at(jsBuilt, 'var-loop')} 循环里的 var\n本期赞助：随手卡片`,
      tags: ['JavaScript', '前端', '编程入门', '踩坑', '学习'],
      danmaku: [
        { time: sec(jsBuilt, 'greet', 3), text: '来了来了', sent: '11-20 21:06' },
        { time: sec(jsBuilt, 'float', 14), text: '0.1+0.2 经典', sent: '11-20 21:10' },
        { time: sec(jsBuilt, 'float', 20), text: '0.30000000000000004 背下来了', sent: '11-21 08:31' },
        { time: sec(jsBuilt, 'equal', 22), text: '我只用三个等号', sent: '11-21 12:02' },
        { time: sec(jsBuilt, 'ad', 2), text: '恰饭了恰饭了', sent: '11-20 21:15' },
        { time: sec(jsBuilt, 'ad', 4), text: `空降 ${at(jsBuilt, 'typeof')}`, sent: '11-20 22:40' },
        { time: sec(jsBuilt, 'sort', 18), text: '第四个我也踩过', sent: '11-21 09:17' },
        { time: sec(jsBuilt, 'sort', 36), text: '排行榜那个太真实了', sent: '11-22 19:44' },
        { time: sec(jsBuilt, 'sort-again', 6), text: '知道了知道了', sent: '11-21 13:25' },
        { time: sec(jsBuilt, 'parseint', 10), text: '这题面试真考过', sent: '11-23 10:03' },
        { time: sec(jsBuilt, 'interview', 8), text: '找楼哈哈哈哈', sent: '11-21 23:51' },
        { time: sec(jsBuilt, 'var-loop', 30), text: '现在还有人用 var 吗', sent: '11-22 07:12' },
        { time: sec(jsBuilt, 'outro', 6), text: '三连了，等 git 那期', sent: '11-20 21:30' }
      ]
    }
  },
  {
    bvid: 'BV1dryGitUn1',
    aid: 9002,
    cid: 90021,
    owner: UPLOADER.name,
    media: 'media/git-undo.mp4',
    cover: 'media/git-undo.jpg',
    built: gitBuilt,
    official: 'UP 主演示 git 中撤销操作的四种方法：用 commit --amend 修改上一次提交，用 reset --soft 撤回提交并保留改动，用 restore 还原文件，以及通过 reflog 恢复误删的分支。',
    notes: {
      greet: { title: '开场寒暄', summary: '阿柚打招呼，说这期讲 git 操作错了的四个后悔药。', importance: 1 },
      amend: {
        title: 'commit --amend 补救上一个提交',
        summary: '漏了文件或提交信息写错：先 add 漏掉的文件，再 git commit --amend，改动合进上一个提交，还能改提交信息。已经推到远端的提交别这么改，要强制推送，会坑到别人。',
        importance: 5
      },
      soft: { title: 'reset --soft 撤回提交', summary: 'git reset --soft HEAD~1 撤回上一个提交，改动都还在暂存区，一行代码都不会丢；git status 能看到文件都还在。', importance: 5 },
      restore: { title: 'restore 丢掉文件的改动', summary: 'git restore 加文件名，把这个文件恢复到上次提交的样子；这个操作真的会丢改动，回车之前想清楚。', importance: 4 },
      story: { title: '实习时手滑的经历', summary: '阿柚讲实习时手滑 restore 掉一个下午的代码，加班重写到十一点。', importance: 1 },
      reflog: {
        title: 'reflog 找回删掉的分支',
        summary: 'git branch -D 删掉分支后提交还在，只是没有名字指着它；用 git reflog 找到提交编号，再 git branch 分支名 编号，分支就回来了。reflog 默认保留九十天。',
        importance: 5
      },
      outro: { title: '结尾求三连', summary: '提醒收藏，求一键三连。', importance: 1 }
    },
    digest: {
      tldr: 'git 提交错了的四个办法：commit --amend 补救上一个提交，reset --soft 撤回提交，restore 丢掉文件改动，reflog 找回删掉的分支。',
      takeaways: [
        '漏文件、写错提交信息：add 之后 git commit --amend',
        '推到远端的提交别 amend，会要强制推送',
        'git reset --soft HEAD~1 撤回提交，改动还在暂存区',
        'git restore 文件名 会真的丢掉改动',
        '分支删了用 git reflog 找编号，再建回来；reflog 保留九十天'
      ],
      chapters: [
        { block: 'amend', title: '补救上一个提交', summary: 'commit --amend' },
        { block: 'soft', title: '撤回提交', summary: 'reset --soft' },
        { block: 'restore', title: '丢掉文件改动', summary: 'restore' },
        { block: 'reflog', title: '找回删掉的分支', summary: 'reflog' }
      ]
    },
    answers: [
      {
        match: /数据|数字|例子|举例/,
        answer: '具体数字有两个：撤回提交用的是 HEAD~1，也就是往回一个提交 {soft}；reflog 默认保留九十天，所以删掉的分支三个月内都还能找回来 {reflog}。'
      },
      {
        match: /amend|提交信息|漏/i,
        answer: '先把漏掉的文件 add 进来，再 git commit --amend，这次的改动会合进上一个提交，还能顺便改提交信息 {amend}。已经推到远端的提交别这么改，不然要强制推送，会坑到别人 {amend}。'
      },
      {
        match: /reset|soft|撤回/i,
        answer: '用 git reset --soft HEAD~1：上一个提交没了，但改动都还在暂存区里，一行代码都不会丢 {soft}。视频里接着用 git status 看了一下，文件都还在 {soft}。'
      },
      {
        match: /restore|丢|还原/i,
        answer: 'git restore 加文件名，就能把这个文件恢复到上次提交的样子 {restore}。这个操作是真的会丢改动的，UP 主提醒回车之前想清楚 {restore}。'
      },
      {
        match: /reflog|分支|找回|删/i,
        answer: '分支用 git branch -D 删掉以后，提交其实还在，只是没有名字指着它 {reflog}。用 git reflog 找到那个提交的编号，再 git branch 分支名 编号，分支就回来了；reflog 默认保留九十天 {reflog}。'
      },
      {
        match: /推送|远端|push/i,
        answer: '已经推到远端的提交别用 amend 改，不然要强制推送，会坑到别人 {amend}。'
      }
    ],
    page: {
      views: '1.1万',
      danmakuCount: 156,
      date: '2026-11-27 20:30',
      desc: `上期说好的 git 后悔药。\n${at(gitBuilt, 'amend')} commit --amend\n${at(gitBuilt, 'soft')} reset --soft\n${at(gitBuilt, 'restore')} restore\n${at(gitBuilt, 'reflog')} reflog 找回分支`,
      tags: ['git', '编程入门', '程序员', '后悔药'],
      danmaku: [
        { time: sec(gitBuilt, 'greet', 3), text: '来了', sent: '11-27 20:31' },
        { time: sec(gitBuilt, 'amend', 10), text: 'amend 天天用', sent: '11-27 20:40' },
        { time: sec(gitBuilt, 'amend', 26), text: '推过的别 amend 记住了', sent: '11-28 09:12' },
        { time: sec(gitBuilt, 'soft', 12), text: 'soft 是真救命', sent: '11-27 21:03' },
        { time: sec(gitBuilt, 'restore', 8), text: 'restore 之前先 stash 一下', sent: '11-28 13:30' },
        { time: sec(gitBuilt, 'story', 6), text: '组长笑了一个礼拜哈哈哈', sent: '11-27 22:18' },
        { time: sec(gitBuilt, 'reflog', 14), text: 'reflog 救过我的命', sent: '11-28 00:47' },
        { time: sec(gitBuilt, 'reflog', 30), text: '九十天，学到了', sent: '11-29 11:06' },
        { time: sec(gitBuilt, 'outro', 4), text: '收藏了', sent: '11-27 20:58' }
      ]
    }
  }
];

export function videoByBvid(bvid: string): DemoVideo | undefined {
  return DEMO_VIDEOS.find((v) => v.bvid === bvid);
}

export function videoByTitle(text: string): DemoVideo | undefined {
  return DEMO_VIDEOS.find((v) => text.includes(v.built.video.title));
}

/** The block a moment of the video belongs to (gaps between blocks count as the next block). */
export function blockAt(v: DemoVideo, time: number): string {
  let last = '';
  for (const [id, span] of v.built.spans) {
    last = id;
    if (time < span.end) return id;
  }
  return last;
}

export function lineBlock(v: DemoVideo, line: CaptionLine): string {
  return blockAt(v, (line.from + line.to) / 2);
}
