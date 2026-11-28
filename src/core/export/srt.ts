import type { CaptionLine } from '../types';

function srtTime(sec: number): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

/** The transcript as an SRT file, the format video players and subtitle editors open. */
export function toSrt(lines: CaptionLine[]): string {
  return lines
    .filter((l) => l.text.trim())
    .map((l, i) => `${i + 1}\n${srtTime(l.from)} --> ${srtTime(Math.max(l.to, l.from + 0.5))}\n${l.text.trim()}\n`)
    .join('\n');
}
