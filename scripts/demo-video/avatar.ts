import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

// 用法：npx tsx scripts/demo-video/avatar.ts
// 在线演示里 UP 主“阿柚”的头像：16×16 的像素画柚子，米色底，输出 96 像素的 demo/public/media/avatar.png
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PALETTE: Record<string, string> = { b: '#FFF4D6', G: '#3E8A3A', g: '#6BBF59', o: '#C98A1E', y: '#FFE28A', Y: '#F5C04A', w: '#FFF9DD' };
const ART = [
  'bbbbbbbbbbbbbbbb',
  'bbbbbbbGGbbbbbbb',
  'bbbbbbGggGbbbbbb',
  'bbbbbbbGGbbbbbbb',
  'bbbbboooooobbbbb',
  'bbbooyyyyyyoobbb',
  'bboywwyyyyyyYobb',
  'bboywyyyyyyyYobb',
  'boyyyyyyyyyyYYob',
  'boyyyyyyyyyyYYob',
  'boyyyyyyyyyYYYob',
  'bboyyyyyyyyYYobb',
  'bboYyyyyyyYYYobb',
  'bbbooYYYYYYoobbb',
  'bbbbboooooobbbbb',
  'bbbbbbbbbbbbbbbb'
];
const rects = ART.flatMap((row, y) => [...row].map((c, x) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${PALETTE[c]}"/>`)).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`;
writeFileSync(path.join(ROOT, 'demo/public/media/avatar.png'), new Resvg(svg, { fitTo: { mode: 'width', value: 96 }, shapeRendering: 0 }).render().asPng());
console.log('saved');
