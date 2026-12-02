import { AlertTriangle, BookOpen, CheckCircle2, ChevronDown, ChevronRight, CircleDashed, Loader2, Search, Wrench } from 'lucide-react';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { heatmap, segmentStats } from '../core/playback';
import type { Trace } from '../core/trace/tracer';
import { traceTotals } from '../core/trace/tracer';
import { formatTime } from '../core/transcript/captions';
import { WATER_REASON_LABEL, type OfficialSummary, type Segment, type VideoDigest } from '../core/types';
import type { ChatTurnRecord, CitationRecord, JobState, SearchResultItem } from '../shared/protocol';
import type { LiveTurn } from './hooks';
import brandMark from './brand-mark.png?inline';
import { segmentColor } from './segmentColor';

export type SeekFn = (time: number, bvid?: string) => void;

export function cx(...xs: Array<string | false | null | undefined>): string {
  return xs.filter(Boolean).join(' ');
}

/** 产品标志：16×16 的像素小毛巾（由 scripts/icon/icon.ts 生成），按 16 像素显示，每一格正好占整数个屏幕点。
 * 图片直接写进代码里，放在 B 站页面的 Shadow DOM 里也不用向扩展另外要文件。 */
export function BrandMark() {
  return <img src={brandMark} alt="" className="h-4 w-4 shrink-0 [image-rendering:pixelated]" />;
}

export function Ts({ t, onSeek, bvid, className }: { t: number; onSeek: SeekFn; bvid?: string; className?: string }) {
  return (
    <button type="button" className={cx('ts', className)} onClick={() => onSeek(t, bvid)} title="跳到这里">
      {formatTime(t)}
    </button>
  );
}

function heatColor(kind: 'dry' | 'water' | 'unknown', value: number): string {
  return kind === 'unknown' ? '#f8fafc' : segmentColor({ kind, importance: value * 5 });
}

/**
 * Timeline bar in the same colours as the strip on Bilibili's progress bar: pink deepens with
 * importance, grey is filler, blank is not analysed yet. Highlights get no extra mark here (the
 * list labels them "重点"); hovering names the segment and says whether it is one.
 */
export function Heatmap({
  segments,
  duration,
  current,
  onSeek,
  highlightIds,
  height = 14
}: {
  segments: Segment[];
  duration: number;
  current?: number;
  onSeek: SeekFn;
  highlightIds?: string[];
  height?: number;
}) {
  const cells = useMemo(() => heatmap(segments, duration), [segments, duration]);
  const hl = new Set(highlightIds ?? []);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  if (!duration) return null;
  const segAt = (t: number) => segments.find((s) => t >= s.start && t < s.end);
  const hovered = hover ? segAt(hover.t) : undefined;
  return (
    <div className="relative select-none">
      <div
        className="relative w-full cursor-pointer overflow-hidden rounded-md bg-slate-100"
        style={{ height }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = Math.max(0, Math.min(r.width, e.clientX - r.left));
          setHover({ x, t: (x / r.width) * duration });
        }}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onSeek(((e.clientX - r.left) / r.width) * duration);
        }}
      >
        {cells.map((c, i) => (
          <div
            key={i}
            className="absolute top-0 h-full"
            style={{ left: `${(c.start / duration) * 100}%`, width: `${Math.max(0.15, ((c.end - c.start) / duration) * 100)}%`, background: heatColor(c.kind, c.value) }}
          />
        ))}
        {current !== undefined && <div className="absolute top-0 h-full w-[2px] bg-slate-900" style={{ left: `${(current / duration) * 100}%` }} />}
      </div>
      {hover && (
        <div className="pointer-events-none absolute -top-1 z-10 max-w-[260px] -translate-x-1/2 -translate-y-full rounded-lg bg-slate-900 px-2 py-1 text-[11px] leading-snug text-white shadow" style={{ left: Math.max(60, hover.x) }}>
          <span className="font-mono">{formatTime(hover.t)}</span>
          {hovered && (
            <>
              {' · '}
              {hovered.kind === 'water' ? `可跳过：${hovered.waterReason ? WATER_REASON_LABEL[hovered.waterReason] : '注水'}` : `${hl.has(hovered.id) ? '重点 · ' : ''}${hovered.title}`}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** 出错的地方旁边的“反馈这个问题”，打开 GitHub 上预先填好的问题模板 */
export function FeedbackLink({ href }: { href: string }) {
  return (
    <a className="whitespace-nowrap text-bili-blue hover:underline" href={href} target="_blank" rel="noreferrer">
      反馈这个问题
    </a>
  );
}

export function JobBar({ job, onResume, onCancel, onRetryFresh, feedbackHref }: { job: JobState | null; onResume: () => void; onCancel: () => void; onRetryFresh?: () => void; feedbackHref?: string }) {
  if (!job || job.status === 'done') return null;
  const active = ['queued', 'fetching', 'running'].includes(job.status);
  const pct = job.linesTotal ? Math.round((job.linesDone / job.linesTotal) * 100) : 0;
  const resumable = ['interrupted', 'cancelled', 'failed'].includes(job.status);
  return (
    <div className={cx('rounded-lg border px-3 py-2 text-[12px]', job.status === 'failed' ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50')}>
      <div className="flex items-center gap-2">
        {active ? <Loader2 className="h-3.5 w-3.5 animate-spin text-bili-pink" /> : job.status === 'failed' ? <AlertTriangle className="h-3.5 w-3.5 text-red-500" /> : <CircleDashed className="h-3.5 w-3.5 text-slate-400" />}
        <span className="font-medium text-slate-700">{job.message}</span>
        {active && job.linesTotal > 0 && <span className="text-slate-400">{pct}%</span>}
        <span className="flex-1" />
        {active && (
          <button className="btn-ghost !px-2 !py-0.5 text-[12px]" onClick={onCancel}>
            停止
          </button>
        )}
        {resumable && (
          <button className="btn-outline !px-2 !py-0.5 text-[12px]" onClick={onResume}>
            继续
          </button>
        )}
        {job.status === 'failed' && onRetryFresh && (
          <button className="btn-ghost !px-2 !py-0.5 text-[12px]" onClick={onRetryFresh}>
            重新开始
          </button>
        )}
      </div>
      {active && job.linesTotal > 0 && (
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-bili-pink transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
      {job.error && (
        <div className="mt-1 break-all text-[11px] text-red-600">
          {job.error}
          {feedbackHref && (
            <span className="ml-2">
              <FeedbackLink href={feedbackHref} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Bilibili's own AI summary: shown for every video that has one, no API key needed. */
export function OfficialSummaryView({ official, onSeek }: { official: OfficialSummary; onSeek: SeekFn }) {
  return (
    <section className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2.5">
      <h4 className="mb-1 flex items-center gap-1 text-[12px] font-semibold text-slate-500">
        <BookOpen className="h-3.5 w-3.5 text-bili-blue" /> B 站 AI 总结
      </h4>
      {official.summary && <p className="text-[12px] leading-relaxed text-slate-700">{official.summary}</p>}
      {official.outline.length > 0 && (
        <ol className="mt-2 space-y-1.5">
          {official.outline.map((o, i) => (
            <li key={i} className="text-[12px]">
              <div className="flex items-start gap-1.5">
                <Ts t={o.start} onSeek={onSeek} />
                <span className="font-medium text-slate-800">{o.title}</span>
              </div>
              {o.points.length > 0 && (
                <ul className="mt-0.5 space-y-0.5 pl-12 text-slate-500">
                  {o.points.map((pt, j) => (
                    <li key={j}>
                      <button type="button" className="text-left hover:text-bili-blue" onClick={() => onSeek(pt.time)}>
                        {pt.text}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function DigestView({ digest, segments, onSeek, stats = true }: { digest: VideoDigest | null; segments: Segment[]; onSeek: SeekFn; stats?: boolean }) {
  const highlights = segments.filter((s) => digest?.highlightIds.includes(s.id));
  const { waterSec, dryShare } = segmentStats(segments);
  return (
    <div className="space-y-4">
      {digest?.tldr && <p className="text-[13px] leading-relaxed text-slate-700">{digest.tldr}</p>}
      {stats && dryShare !== null && (
        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className="chip bg-bili-pink/10 text-bili-pink">干货 {Math.round(dryShare * 100)}%</span>
          <span className="chip bg-slate-100 text-slate-500">可跳过 {formatTime(waterSec)}</span>
          <span className="chip bg-slate-100 text-slate-500">{segments.length} 个片段</span>
        </div>
      )}
      {highlights.length > 0 && (
        <section>
          <h4 className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-slate-500">
            <HighlightTag /> 只看这几段
          </h4>
          <ul className="space-y-1.5">
            {highlights.map((s) => (
              <li key={s.id} className="rounded-lg bg-slate-50 px-2.5 py-2">
                <div className="flex items-start gap-1.5">
                  <Ts t={s.start} onSeek={onSeek} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-slate-800">{s.title}</div>
                    <div className="text-[12px] leading-relaxed text-slate-600">{s.summary}</div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {digest && digest.takeaways.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-[12px] font-semibold text-slate-500">要点</h4>
          <ul className="list-disc space-y-1 pl-4 text-[12px] leading-relaxed text-slate-700">
            {digest.takeaways.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      )}
      {digest && digest.chapters.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-[12px] font-semibold text-slate-500">章节</h4>
          <ol className="space-y-1">
            {digest.chapters.map((c, i) => (
              <li key={i} className="flex items-start gap-1.5 text-[12px]">
                <Ts t={c.start} onSeek={onSeek} />
                <div>
                  <span className="font-medium text-slate-800">{c.title}</span>
                  {c.summary && <span className="text-slate-500"> — {c.summary}</span>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/** The label for the segments in "只看这几段", the same wherever a segment is listed. */
function HighlightTag() {
  return <span className="chip shrink-0 bg-bili-pink/10 text-bili-pink">重点</span>;
}

/**
 * Every segment in order. Each row carries two things only: a bar on the left in the same colour
 * the segment has on the progress bar, and a worded tag ("重点", or the kind of filler). The
 * word-overlap check against the transcript is a debugging hint, not a guarantee, so it shows
 * only in developer mode and only as text. With `onCorrect`, hovering a row offers to fix its
 * label: filler that is not filler, or content that can be skipped.
 */
export function SegmentList({ segments, onSeek, current, highlightIds, showGrounding = false, onCorrect }: { segments: Segment[]; onSeek: SeekFn; current?: number; highlightIds?: string[]; showGrounding?: boolean; onCorrect?: (segmentId: string, kind: Segment['kind']) => void }) {
  const hl = new Set(highlightIds ?? []);
  return (
    <div className="space-y-2">
      <p className="text-[11px] leading-relaxed text-slate-400">左边的颜色和进度条上一致：粉色越深越重要，灰色可以跳过。标错了的段，鼠标移上去可以改。</p>
      <ul className="space-y-1">
        {segments.map((s) => {
          const active = current !== undefined && current >= s.start && current < s.end;
          const water = s.kind === 'water';
          return (
            <li key={s.id} className={cx('group rounded-r-lg border-l-4 py-1.5 pl-2 pr-2 text-[12px]', active ? 'bg-bili-blue/10' : 'hover:bg-slate-50')} style={{ borderLeftColor: segmentColor(s) }}>
              <div className="flex items-start gap-1.5">
                <Ts t={s.start} onSeek={onSeek} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {water ? <span className="chip shrink-0 bg-slate-100 text-slate-500">{s.waterReason ? WATER_REASON_LABEL[s.waterReason] : '注水'}</span> : hl.has(s.id) ? <HighlightTag /> : null}
                    <span className={cx('truncate font-medium', water ? 'text-slate-500' : 'text-slate-800')}>{s.title}</span>
                    {s.corrected && <span className="shrink-0 text-[11px] text-slate-400">你改过</span>}
                    {onCorrect && (
                      <button
                        className="ml-auto shrink-0 rounded px-1.5 py-0.5 text-[11px] text-slate-400 opacity-0 hover:bg-slate-200 hover:text-slate-600 focus:opacity-100 group-hover:opacity-100"
                        title={water ? '这段有内容，以后不再跳过' : '这段可以跳过'}
                        onClick={() => onCorrect(s.id, water ? 'dry' : 'water')}
                      >
                        {water ? '不是注水' : '可以跳过'}
                      </button>
                    )}
                  </div>
                  {!water && s.summary && <div className="mt-0.5 leading-relaxed text-slate-600">{s.summary}</div>}
                  {!water && s.keyPoints.length > 0 && (
                    <ul className="mt-0.5 list-disc pl-4 text-slate-500">
                      {s.keyPoints.map((k, i) => (
                        <li key={i}>{k}</li>
                      ))}
                    </ul>
                  )}
                  {showGrounding && s.grounding && <div className="mt-0.5 text-[11px] text-slate-400">摘要和字幕词面重合 {Math.round(s.grounding.lexical * 100)}%</div>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Looks up a caption line's start time; `bvid` is set for citations into another library video. */
export type LineTime = (line: number, bvid?: string) => number | undefined;

const CITE_SPLIT = /(\[(?:BV[0-9A-Za-z]{10}\s+)?L\d{1,5}(?:\s*[-–~]\s*L?\d{1,5})?\]|\*\*[^*]+\*\*)/g;
const CITE_ONE = /^\[(?:(BV[0-9A-Za-z]{10})\s+)?L(\d{1,5})(?:\s*[-–~]\s*L?(\d{1,5}))?\]$/;

/** Render an answer: paragraphs, lists, **bold**, and [L123] / [BV.. L123] citations as seek buttons. */
export function AnswerText({ text, citations, lineTime, onSeek }: { text: string; citations?: CitationRecord[]; lineTime?: LineTime; onSeek: SeekFn }) {
  const byRaw = new Map((citations ?? []).map((c) => [c.raw, c]));
  const renderInline = (line: string, key: number): ReactNode => (
    <Fragment key={key}>
      {line.split(CITE_SPLIT).map((p, i) => {
        const m = p.match(CITE_ONE);
        if (m) {
          const rec = byRaw.get(p);
          const t = rec?.time ?? lineTime?.(Number(m[2]), m[1]);
          if (t === undefined) return <span key={i} className="text-slate-400">{p}</span>;
          const weak = rec?.supported === false;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSeek(t, m[1])}
              className={cx('ts mx-0.5 align-baseline', weak && '!text-amber-600')}
              title={weak ? '这句话和引用的字幕对不太上，请自己核对' : m[1] ? `跳到 ${m[1]} 的 ${formatTime(t)}` : '跳到这里'}
            >
              {m[1] ? `${m[1].slice(2, 8)}… ${formatTime(t)}` : formatTime(t)}
            </button>
          );
        }
        if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </Fragment>
  );
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-slate-800">
      {blocks.map((b, bi) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*([-*]|\d+[.、])\s+/.test(l))) {
          return (
            <ul key={bi} className="list-disc space-y-0.5 pl-4">
              {lines.map((l, i) => (
                <li key={i}>{renderInline(l.replace(/^\s*([-*]|\d+[.、])\s+/, ''), i)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bi}>
            {lines.map((l, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {renderInline(l.replace(/^#+\s*/, ''), i)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const TOOL_LABEL: Record<string, string> = {
  list_videos: '列出视频',
  search_library: '检索知识库',
  read_transcript: '阅读字幕'
};

export function ToolSteps({ tools }: { tools: Array<{ name: string; summary?: string; args?: Record<string, unknown> }> }) {
  const [open, setOpen] = useState(false);
  if (tools.length === 0) return null;
  return (
    <div className="text-[11px] text-slate-500">
      <button type="button" className="flex items-center gap-1 hover:text-slate-700" onClick={() => setOpen(!open)}>
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Wrench className="h-3 w-3" /> 调用了 {tools.length} 次工具
      </button>
      {open && (
        <ul className="mt-1 space-y-0.5 border-l-2 border-slate-200 pl-2">
          {tools.map((t, i) => (
            <li key={i}>
              <span className="font-medium text-slate-600">{TOOL_LABEL[t.name] ?? t.name}</span>
              {t.args && Object.keys(t.args).length > 0 && <span className="text-slate-400"> {Object.values(t.args).map(String).join(' / ')}</span>}
              {t.summary && <span> → {t.summary}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ChatThread({
  turns,
  live,
  error,
  lineTime,
  onSeek
}: {
  turns: ChatTurnRecord[];
  live: LiveTurn | null;
  error: string | null;
  lineTime?: LineTime;
  onSeek: SeekFn;
}) {
  return (
    <div className="space-y-3">
      {turns.map((t, i) =>
        t.role === 'user' ? (
          <div key={i} className="ml-8 rounded-xl rounded-tr-sm bg-bili-blue/10 px-3 py-2 text-[13px] text-slate-800">
            {t.content}
          </div>
        ) : (
          <div key={i} className="space-y-1.5">
            {t.tools && <ToolSteps tools={t.tools} />}
            {t.error ? <div className="rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-600">{t.error}</div> : <AnswerText text={t.content} citations={t.citations} lineTime={lineTime} onSeek={onSeek} />}
            {t.citations && t.citations.length > 0 && (
              <div className="flex items-center gap-1 text-[10px] text-slate-400">
                <CheckCircle2 className="h-3 w-3" />
                {t.citations.filter((c) => c.supported).length}/{t.citations.length} 处引用和字幕对得上
              </div>
            )}
          </div>
        )
      )}
      {live && (
        <div className="space-y-1.5">
          <div className="ml-8 rounded-xl rounded-tr-sm bg-bili-blue/10 px-3 py-2 text-[13px] text-slate-800">{live.question}</div>
          {live.tools.length > 0 && (
            <ul className="space-y-0.5 text-[11px] text-slate-500">
              {live.tools.map((t) => (
                <li key={t.id} className="flex items-center gap-1">
                  {t.summary ? <CheckCircle2 className="h-3 w-3 text-emerald-500" /> : <Loader2 className="h-3 w-3 animate-spin" />}
                  {t.name === 'search_transcript' || t.name === 'search_library' ? <Search className="h-3 w-3" /> : <Wrench className="h-3 w-3" />}
                  {TOOL_LABEL[t.name] ?? t.name} {Object.values(t.args).map(String).join(' / ')}
                  {t.summary && <span className="text-slate-400"> → {t.summary}</span>}
                </li>
              ))}
            </ul>
          )}
          {live.answer ? (
            <AnswerText text={live.answer} lineTime={lineTime} onSeek={onSeek} />
          ) : (
            <div className="flex items-center gap-1 text-[12px] text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> 思考中…
            </div>
          )}
        </div>
      )}
      {error && !live && turns.length === 0 && <div className="rounded-lg bg-red-50 px-3 py-2 text-[12px] text-red-600">{error}</div>}
    </div>
  );
}

export function SearchResults({ items, onSeek, showVideo }: { items: SearchResultItem[]; onSeek: (item: SearchResultItem) => void; showVideo?: boolean }) {
  if (items.length === 0) return <div className="py-6 text-center text-[12px] text-slate-400">没有找到相关内容</div>;
  return (
    <ul className="space-y-1.5">
      {items.map((it, i) => (
        <li key={i} className="cursor-pointer rounded-lg border border-slate-100 px-2.5 py-2 hover:border-bili-blue/40 hover:bg-bili-blue/5" onClick={() => onSeek(it)}>
          <div className="mb-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="font-mono text-bili-blue">{formatTime(it.start)}</span>
            {showVideo && <span className="truncate">《{it.videoTitle}》</span>}
            <span className="flex-1" />
            <span>{it.via.join('+')}</span>
          </div>
          {it.context && <div className="text-[12px] font-medium text-slate-700">{it.context.split('：')[0]}</div>}
          <div className="line-clamp-3 text-[12px] leading-relaxed text-slate-600">{it.text}</div>
        </li>
      ))}
    </ul>
  );
}

export function TraceList({ traces }: { traces: Trace[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (traces.length === 0) return <div className="py-6 text-center text-[12px] text-slate-400">还没有记录</div>;
  return (
    <ul className="space-y-2">
      {traces.map((t) => {
        const tot = traceTotals(t);
        const isOpen = open === t.id;
        return (
          <li key={t.id} className="rounded-lg border border-slate-200">
            <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px]" onClick={() => setOpen(isOpen ? null : t.id)}>
              {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              <span className="chip bg-slate-100 text-slate-600">{t.kind === 'analysis' ? '分析' : t.kind === 'chat' ? '问答' : '检索'}</span>
              <span className="min-w-0 flex-1 truncate text-slate-700">{t.title}</span>
              <span className="shrink-0 text-slate-400">
                {tot.llmCalls} 次调用 · {(tot.promptTokens + tot.completionTokens).toLocaleString()} tok
                {tot.cachedTokens > 0 && ` · 缓存 ${Math.round((tot.cachedTokens / Math.max(1, tot.promptTokens)) * 100)}%`}
                {tot.costUsd > 0 && ` · $${tot.costUsd < 0.01 ? tot.costUsd.toFixed(4) : tot.costUsd.toFixed(3)}`} · {(tot.wallMs / 1000).toFixed(1)}s
                {tot.errors > 0 && <span className="text-red-500"> · {tot.errors} 错误</span>}
              </span>
            </button>
            {isOpen && <TraceTimeline trace={t} />}
          </li>
        );
      })}
    </ul>
  );
}

function TraceTimeline({ trace }: { trace: Trace }) {
  const end = trace.endedAt ?? Math.max(...trace.spans.map((s) => s.end ?? s.start), trace.startedAt + 1);
  const span = Math.max(1, end - trace.startedAt);
  const color: Record<string, string> = { stage: 'bg-slate-300', llm: 'bg-bili-pink', tool: 'bg-bili-blue', retrieval: 'bg-emerald-400', embed: 'bg-violet-400' };
  return (
    <div className="max-h-80 overflow-auto border-t border-slate-100 px-3 py-2 scroll-thin">
      {trace.spans.map((s) => (
        <div key={s.id} className="grid grid-cols-[160px_1fr_90px] items-center gap-2 py-0.5 text-[11px]">
          <span className={cx('truncate', s.parentId ? 'pl-3 text-slate-500' : 'font-medium text-slate-700')} title={s.error ?? JSON.stringify(s.attrs)}>
            {s.name}
          </span>
          <div className="relative h-2.5 rounded bg-slate-50">
            <div
              className={cx('absolute top-0 h-full rounded', s.status === 'error' ? 'bg-red-400' : color[s.kind] ?? 'bg-slate-300')}
              style={{ left: `${((s.start - trace.startedAt) / span) * 100}%`, width: `${Math.max(0.5, (((s.end ?? end) - s.start) / span) * 100)}%` }}
            />
          </div>
          <span className="text-right font-mono text-slate-400">
            {(((s.end ?? end) - s.start) / 1000).toFixed(1)}s{s.attrs.completionTokens !== undefined ? ` ${s.attrs.completionTokens}t` : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      {icon}
      <div className="text-[13px] font-medium text-slate-700">{title}</div>
      {children && <div className="text-[12px] leading-relaxed text-slate-500">{children}</div>}
    </div>
  );
}
