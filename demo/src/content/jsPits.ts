import type { Fixture } from '../../../eval/fixtures/types';

/**
 * 在线演示的第一期：一个普通 UP 主录的编程小教程。字幕按 B 站 AI 字幕的样子写，口语、带口头语，
 * 中间有开场寒暄、口播广告、重复和跑题，给跳过按钮和注水标记一个真实的用处。全部是为本仓库原创的内容。
 * 每段的 code 是录屏里真的敲进编辑器、真的运行的代码（scripts/demo-video/record.ts）。
 */
export interface DemoBlock {
  /** 录屏画面：编辑器里敲代码并运行、广告页、终端、只有标题的编辑器 */
  scene: 'code' | 'ad' | 'idle';
  code?: string;
}

export const jsPits: Fixture & { scenes: Record<string, DemoBlock> } = {
  id: 'js-pits',
  title: 'JS 新手必踩的 6 个坑，第 4 个我踩了整整三年',
  blocks: [
    {
      id: 'greet',
      kind: 'water',
      reason: 'smalltalk',
      text: '哈喽大家好，我是阿柚。上期讲完异步之后，评论区好多人说，能不能讲讲新手最容易踩的坑，那今天就来了。我先喝口水啊。好，今天一共六个坑，第四个我自己踩了整整三年，大家看完可以在弹幕里扣一下，你踩过几个。'
    },
    {
      id: 'float',
      kind: 'dry',
      key: true,
      text: '第一个坑，0.1 加 0.2。我们直接跑一下，0.1 加 0.2，回车。你看，结果不是 0.3，是 0.30000000000000004。这个不是 JS 的锅，所有用二进制存小数的语言都这样。要比较两个小数，别直接用等号，看它们的差是不是小于 Number.EPSILON。要是算钱，干脆全部换成分来算，都变成整数就没这个问题了。'
    },
    {
      id: 'equal',
      kind: 'dry',
      text: '第二个坑，两个等号和三个等号。两个等号会先做类型转换再比较，比如空字符串两个等号 0，是 true，字符串 0 两个等号 false，也是 true。这种结果谁也记不住，所以我的建议就一句话，永远用三个等号。三个等号不转换类型，类型不一样直接就是 false。'
    },
    {
      id: 'ad',
      kind: 'water',
      reason: 'ad',
      text: '说到这儿插一句，这期视频是随手卡片赞助的。它是一个记笔记的小工具，看到有用的代码片段，按一下快捷键就能存成一张卡片，还能按标签找回来。我自己踩过的坑也都是拿它记的。新用户前三个月免费，链接我放在评论区置顶了。好，我们继续。'
    },
    {
      id: 'typeof',
      kind: 'dry',
      text: '第三个坑，typeof null。跑一下，typeof null，结果是 object。null 明明不是对象，这是 JS 第一个版本留下来的老问题，后来为了不搞坏已经有的网页，一直没改。所以判断是不是 null，就直接写三个等号 null，别用 typeof。'
    },
    {
      id: 'sort',
      kind: 'dry',
      key: true,
      text: '第四个坑，就是我踩了三年的那个，数组排序。一个数组，10、9、1，调用 sort，你猜结果是什么？跑一下，1、10、9。因为 sort 默认会把每个元素转成字符串，再一个字符一个字符地比，字符串 10 就排到了 9 前面。正确的写法是传一个比较函数，a 减 b 是从小到大，b 减 a 是从大到小。我以前写排行榜，分数一过十就乱了，查了一下午才查出来。'
    },
    {
      id: 'sort-again',
      kind: 'water',
      reason: 'repeat',
      text: '这个真的很重要啊，我再说一遍，sort 一定要传比较函数，a 减 b 从小到大，b 减 a 从大到小，不传的话它是按字符串排的。记住了，sort 要传比较函数。'
    },
    {
      id: 'parseint',
      kind: 'dry',
      key: true,
      text: '第五个坑，map 加 parseInt。字符串数组 1、2、3，map 一下 parseInt，结果是 1、NaN、NaN。原因是 map 会给回调传三个参数，元素、下标和整个数组，parseInt 正好把第二个参数当成进制。所以第二个元素变成了按 1 进制解析 2，第三个是按 2 进制解析 3，都不合法。改成 map Number，或者写个箭头函数，只把元素传进去就好了。'
    },
    {
      id: 'interview',
      kind: 'water',
      reason: 'offtopic',
      text: '这道题我去年面试还真被问到过。那家公司在园区最里面那栋楼，我绕了二十分钟才找到，进门的时候一身汗，面试官还以为我紧张。后来那家我也没去，扯远了扯远了。'
    },
    {
      id: 'var-loop',
      kind: 'dry',
      key: true,
      text: '最后一个坑，循环里用 var。for 循环用 var 声明 i，循环里 setTimeout 打印 i，跑一下，打印出来是三个 3。因为 var 没有块级作用域，三个回调拿到的是同一个 i，等它们执行的时候，循环早就跑完了。把 var 换成 let，每一轮都有自己的 i，打印出来就是 0、1、2。'
    },
    {
      id: 'outro',
      kind: 'water',
      reason: 'smalltalk',
      text: '好，六个坑就讲完了。你踩过几个，弹幕里扣一下。觉得有用的话一键三连支持一下，下期讲 git 的后悔药，就是提交错了怎么撤回来。我们下期见，拜拜。'
    }
  ],
  queries: [],
  scenes: {
    greet: { scene: 'idle' },
    float: { scene: 'code', code: 'console.log(0.1 + 0.2)\nconsole.log(0.1 + 0.2 === 0.3)\nconsole.log(Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON)' },
    equal: { scene: 'code', code: "console.log('' == 0)\nconsole.log('0' == false)\nconsole.log('' === 0)" },
    ad: { scene: 'ad' },
    typeof: { scene: 'code', code: 'console.log(typeof null)\nconst x = null\nconsole.log(x === null)' },
    sort: { scene: 'code', code: 'const scores = [10, 9, 1]\nconsole.log(scores.sort())\nconsole.log([10, 9, 1].sort((a, b) => a - b))\nconsole.log([10, 9, 1].sort((a, b) => b - a))' },
    'sort-again': { scene: 'code', code: '// sort 一定要传比较函数\n[10, 9, 1].sort((a, b) => a - b)' },
    parseint: { scene: 'code', code: "console.log(['1', '2', '3'].map(parseInt))\nconsole.log(['1', '2', '3'].map(Number))\nconsole.log(['1', '2', '3'].map((s) => parseInt(s)))" },
    interview: { scene: 'idle' },
    'var-loop': { scene: 'code', code: 'for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i))\n}\nfor (let j = 0; j < 3; j++) {\n  setTimeout(() => console.log(j))\n}' },
    outro: { scene: 'idle' }
  }
};
