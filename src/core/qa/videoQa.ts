import type { ChatMessage, LlmClient, ReasoningLevel } from '../llm/types';
import { formatTime, renderLines } from '../transcript/captions';
import type { CaptionLine, OfficialSummary, Segment, VideoInfo } from '../types';
import { videoHeader } from '../videoHeader';
import { resolveCitations, type Citation } from './citations';

/**
 * Questions about the video being watched, answered with the whole transcript in context.
 *
 * A one-hour Bilibili video is ~15k Chinese characters, far below a modern context window, so
 * there is nothing to retrieve: the model reads everything and cannot miss the passage the
 * way a top-k retriever can. The transcript sits at the start of the prompt and never
 * changes, so follow-up questions hit the provider's prefix cache.
 */

export interface VideoQaInput {
  video: Pick<VideoInfo, 'title' | 'durationSec' | 'bvid' | 'owner' | 'staff'>;
  lines: CaptionLine[];
  segments?: Segment[];
  official?: OfficialSummary | null;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  question: string;
  currentTime?: number;
}

export interface VideoQaResult {
  answer: string;
  citations: Citation[];
}

/** Line number of the first caption at or after `t`, for mapping Bilibili's outline onto lines. */
function lineAt(lines: CaptionLine[], t: number): number {
  const i = lines.findIndex((l) => l.to > t);
  return i < 0 ? lines.length - 1 : i;
}

/**
 * A table of contents for the whole video: our segments when the video has been analysed,
 * otherwise Bilibili's own outline. It gives the model the video's shape before the long
 * transcript, so an overview question gets an answer that spans the whole video instead of
 * a minute-by-minute walk that stops partway (seen on a 100-minute podcast: "前 48 分钟内容概览").
 */
function tableOfContents(input: VideoQaInput): string {
  if (input.segments?.length) {
    return input.segments
      .map((s) => `[L${s.fromLine}-L${s.toLine}] ${formatTime(s.start)} ${s.kind === 'water' ? '（可跳过）' : ''}${s.title}`)
      .join('\n');
  }
  const outline = input.official?.outline ?? [];
  if (outline.length) return outline.map((o) => `[L${lineAt(input.lines, o.start)}] ${formatTime(o.start)} ${o.title}`).join('\n');
  return '';
}

function systemPrompt(input: VideoQaInput): string {
  const toc = tableOfContents(input);
  return `你是 BilibiliDry 的视频助手，帮用户理解一个 B 站视频。下面是视频信息和完整字幕，字幕每行格式为 [行号|时间] 文本，是语音识别的，可能有同音错字。

${videoHeader(input.video)}

回答规则：
- 只根据字幕回答。视频里没讲的就直接说“视频里没讲到”；需要补充常识时，单独一句并标明“视频外补充”。
- 每个来自视频的结论后面用 [L行号] 标出处，例如 [L128]；跨几行就写 [L128-L131]。只引用真正说了这件事的行。
- 先给结论再展开，简洁，用中文，适当用列表。
- 提到某件事时写清是谁做的、谁说的：字幕里能确定是谁，就写名字或称呼；只有一个人讲的视频写“UP 主”；确定不了是谁就写“有人”，不要猜名字。
- 问整个视频讲了什么、有哪些内容这类问题时，要从开头概括到结尾，覆盖全片：把视频按内容分成几大部分（有目录就参照目录，长视频大约 5～10 部分），每部分一两句话加出处。不要逐分钟罗列，也不要只讲前面一部分。
${toc ? `\n目录（按时间顺序）：\n${toc}\n` : ''}
字幕：
${renderLines(input.lines)}`;
}

function contextNote(input: VideoQaInput): string {
  const parts: string[] = [];
  if (input.currentTime !== undefined) {
    const line = input.lines.findIndex((l) => l.to >= input.currentTime!);
    parts.push(`用户现在播放到 ${formatTime(input.currentTime)}${line >= 0 ? `（约第 ${line} 行）` : ''}。`);
  }
  return parts.length ? `（${parts.join(' ')}）\n` : '';
}

export async function askVideo(
  input: VideoQaInput,
  deps: { llm: LlmClient },
  opts: { model?: string; reasoning?: ReasoningLevel; signal?: AbortSignal; onDelta?: (text: string) => void } = {}
): Promise<VideoQaResult> {
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt(input) },
    ...(input.history ?? []).slice(-8).map((t) => ({ role: t.role, content: t.content.slice(0, 3000) }) as ChatMessage),
    { role: 'user', content: `${contextNote(input)}${input.question}` }
  ];
  const res = await deps.llm.chat(
    { purpose: 'qa', model: opts.model, reasoning: opts.reasoning, signal: opts.signal, temperature: 0.3, messages },
    opts.onDelta
  );
  const answer = res.content.trim();
  return { answer, citations: resolveCitations(answer, (bvid) => (!bvid || bvid === input.video.bvid ? input.lines : undefined)) };
}
