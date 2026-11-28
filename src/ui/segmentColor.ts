import type { Segment } from '../core/types';

/**
 * One colour per segment, shared by the strip on Bilibili's progress bar, the timeline and the
 * segment list, so the list reads exactly like the bar: pink deepens with importance (1–5),
 * filler is grey.
 */
export function segmentColor(s: Pick<Segment, 'kind' | 'importance'>): string {
  if (s.kind === 'water') return 'rgba(148,163,184,0.95)';
  const level = Math.min(5, Math.max(1, Math.round(s.importance)));
  return `rgba(251,114,153,${(0.35 + 0.13 * level).toFixed(2)})`;
}
