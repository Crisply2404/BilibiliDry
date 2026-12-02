import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

// 用法：npm run icon（即 tsx scripts/icon/icon.ts <仓库根目录>）
// 像素画图标：浅蓝色的天，一根晾衣绳，两个木夹子夹着一条粉色毛巾，毛巾上印着一个白色播放键，下面往下滴水。
// 意思是把视频晾干。32×32 的画用于 128 像素（放大 4 倍）、1024 像素原图和 32 像素；
// 16×16 的画是另外画的，用于 48 像素（放大 3 倍）和 16 像素。页面里跟在产品名字前面的小标志另有一张 16×16 的画。
const root = process.argv[2];
if (!root) throw new Error('缺少仓库根目录参数');

const PALETTE: Record<string, string> = {
  a: '#D9F3FF', // 天
  A: '#C3EAFF', // 天的下半部
  T: '#8CCBEE', // 方块的边
  W: '#FFFFFF', // 高光、播放键、星星
  r: '#A9744A', // 晾衣绳
  y: '#FFDA8F', // 木夹子
  Y: '#E9A94E', // 木夹子背光面
  n: '#9A6630', // 木夹子轮廓
  p: '#FF8FB1', // 毛巾
  P: '#EE6590', // 毛巾背光面和褶子
  h: '#FFC6D8', // 毛巾亮面
  o: '#C2356A', // 毛巾轮廓
  s: '#FFF3F7', // 毛巾上的白条纹
  b: '#3A8EDB', // 水滴轮廓
  c: '#A6E2FF', // 水
};

type Grid = string[][];

function blank(size: number): Grid {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => '.'));
}

function stamp(grid: Grid, sprite: string[], x: number, y: number) {
  sprite.forEach((row, dy) => [...row].forEach((c, dx) => c !== '.' && (grid[y + dy][x + dx] = c)));
}

function fill(grid: Grid, x0: number, y0: number, x1: number, y1: number, c: string) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y][x] = c;
}

// 底板：圆角方块，角上按像素切掉，四周一圈深一点的边，下半部颜色略深
function plate(size: number, cut: number[]): Grid {
  const g = blank(size);
  for (let y = 0; y < size; y++) {
    const inset = cut[y] ?? cut[size - 1 - y] ?? 0;
    for (let x = inset; x < size - inset; x++) g[y][x] = y >= size * 0.6 ? 'A' : 'a';
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (g[y][x] === '.') continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (g[y + dy]?.[x + dx] ?? '.') === '.');
      if (edge) g[y][x] = 'T';
    }
  }
  return g;
}

const DROP = ['..b..', '.bcb.', 'bcccb', 'bWccb', 'bcccb', '.bbb.'];
const DROP_SMALL = ['.b.', 'bcb', 'bWb', '.b.'];
const STAR = ['.W.', 'WWW', '.W.'];
const PIN = ['nnn', 'nyn', 'nyn', 'nYn', 'nyn', 'nYn', 'nnn'];
const PLAY = ['WW.....', 'WWWW...', 'WWWWWW.', 'WWWWWWW', 'WWWWWW.', 'WWWW...', 'WW.....'];

function art32(): Grid {
  const g = plate(32, [3, 2, 1, 1]);
  // 晾衣绳：两头高，中间被毛巾压低一格
  fill(g, 1, 6, 6, 6, 'r');
  fill(g, 7, 7, 24, 7, 'r');
  fill(g, 25, 6, 30, 6, 'r');
  // 毛巾：搭在绳子上的一截颜色深一点，左边亮、右边暗，靠下有一道白条纹
  fill(g, 6, 7, 25, 23, 'o');
  fill(g, 7, 8, 24, 22, 'p');
  fill(g, 7, 8, 24, 9, 'P');
  fill(g, 7, 10, 8, 22, 'h');
  fill(g, 23, 10, 24, 22, 'P');
  fill(g, 7, 19, 24, 20, 's');
  // 布料的样子：上边在两个夹子之间往下塌一格；下边是波浪形，两个角往下坠；靠下有两道褶子
  fill(g, 12, 7, 19, 7, 'r');
  fill(g, 12, 8, 19, 8, 'o');
  fill(g, 12, 9, 19, 10, 'P');
  stamp(g, ['hp', 'oo'], 7, 23);
  stamp(g, ['pP', 'oo'], 23, 23);
  stamp(g, ['pppp', 'oooo'], 13, 23);
  stamp(g, ['o'], 9, 24);
  stamp(g, ['o'], 22, 24);
  stamp(g, ['o', 'o'], 12, 23);
  stamp(g, ['o', 'o'], 17, 23);
  stamp(g, ['P', 'P', 'P', 'P'], 11, 19);
  stamp(g, ['P', 'P', 'P', 'P'], 20, 19);
  stamp(g, PLAY, 12, 11);
  // 两个木夹子
  stamp(g, PIN, 9, 3);
  stamp(g, PIN, 20, 3);
  // 水：左下角下面挂着一滴大的，整滴都在毛巾左边以内；右边掉下一滴小的
  stamp(g, DROP, 7, 25);
  stamp(g, DROP_SMALL, 20, 25);
  // 两颗星星
  stamp(g, STAR, 26, 12);
  stamp(g, ['W'], 3, 14);
  return g;
}

function art16(): Grid {
  const g = plate(16, [2, 1]);
  fill(g, 1, 3, 14, 3, 'r');
  fill(g, 3, 3, 12, 11, 'o');
  fill(g, 4, 4, 11, 10, 'p');
  fill(g, 4, 4, 11, 4, 'P');
  fill(g, 11, 5, 11, 10, 'P');
  stamp(g, ['W..', 'WW.', 'WWW', 'WW.', 'W..'], 6, 5);
  stamp(g, ['n', 'y', 'n'], 4, 2);
  stamp(g, ['n', 'y', 'n'], 11, 2);
  stamp(g, ['.b.', 'bcb', '.b.'], 4, 12);
  stamp(g, ['W'], 13, 7);
  return g;
}

// 产品标志：卡片顶部和播放器按钮里，跟在文字前面的 16×16 小图。照着游戏道具栏小图标的画法，没有底板，
// 只画一条晾着的毛巾：绳子穿过两个夹子，毛巾上印着播放键，左下角挂一滴水。
// 毛巾占第 3 到第 11 行，中间和旁边文字的中间对齐；绳子、夹子和水滴颜色淡，不影响看起来的高低。
const MARK = [
  '................',
  '....nn....nn....',
  'rrrrynrrrrynrrrr',
  '..ooynooooynoo..',
  '..ohnnppppnnpo..',
  '..ohppWppppppo..',
  '..ohppWWpppppo..',
  '..ohppWWWppppo..',
  '..ohppWWpppppo..',
  '..ohppWppppppo..',
  '..ohppoooopppo..',
  '..oooo....oooo..',
  '...b............',
  '..bcb...........',
  '..bcb...........',
  '...b............'
];

function svg(grid: Grid): string {
  const n = grid.length;
  const rects = grid
    .flatMap((row, y) => row.map((c, x) => (c === '.' ? '' : `<rect x="${x}" y="${y}" width="1" height="1" fill="${PALETTE[c]}"/>`)))
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${rects}</svg>\n`;
}

function png(source: string, size: number): Buffer {
  return new Resvg(source, { fitTo: { mode: 'width', value: size }, shapeRendering: 0 }).render().asPng();
}

function write(path: string, data: string | Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

const large = svg(art32());
const small = svg(art16());
const mark = svg(MARK.map((row) => [...row]));

write(join(root, 'docs/brand/icon.svg'), large);
write(join(root, 'docs/brand/icon-small.svg'), small);
write(join(root, 'docs/brand/icon-1024.png'), png(large, 1024));
const sources: Record<number, string> = { 128: large, 48: small, 32: large, 16: small };
for (const size of [128, 48, 32, 16]) write(join(root, `public/icons/icon${size}.png`), png(sources[size], size));
for (const size of [128, 32]) write(join(root, `demo/public/icons/icon${size}.png`), png(sources[size], size));
write(join(root, 'docs/brand/mark.svg'), mark);
write(join(root, 'src/ui/brand-mark.png'), png(mark, 16));
