/**
 * Summarise several runs of the real-video evaluation:
 *
 *   npx tsx eval/real/summarize.ts eval/results/real-A.json eval/results/real-B.json ...
 *
 * One run's numbers move by a few points from run to run, so each metric is shown as the mean of
 * the runs and the lowest and highest run. Every run is first averaged over videos (analysis) or
 * questions (Q&A), the same way eval/real/run.ts reports a single run.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const files = process.argv.slice(2);
if (files.length < 2) throw new Error('至少给两个评测结果文件');
const runs = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
type Fmt = (x: number) => string;
const pct: Fmt = (x) => `${(x * 100).toFixed(0)}%`;
const num = (digits: number): Fmt => (x) => x.toFixed(digits);
/** 平均值（最低～最高） */
const spread = (xs: number[], fmt: Fmt) => (xs.length ? `${fmt(mean(xs))}（${fmt(Math.min(...xs))}～${fmt(Math.max(...xs))}）` : '–');

const md: string[] = [`# 真实视频评测：${runs.length} 次运行汇总`, '', `模型 \`${runs[0].model}\`，阅卷 \`${runs[0].judge}\`；${runs[0].videos.length} 个视频。每格是 ${runs.length} 次运行的平均值，括号里是最低和最高的一次。`, ''];

const analysisMethods = [...new Set(runs.flatMap((r) => (r.analysis ?? []).map((a: any) => a.method)))] as string[];
if (analysisMethods.length) {
  md.push('## 分析（每次运行先按视频平均）', '', '| 方法 | 注水 Precision | 注水 Recall | 注水 F1 | 干货被判注水 | 重点覆盖关键段 | 重点落在关键段 | 调用次数 | 成本（$） | 耗时（s） |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const m of analysisMethods) {
    const per = runs.map((r) => (r.analysis as any[]).filter((a) => a.method === m && !a.error));
    const col = (fn: (a: any) => number, fmt: Fmt) => spread(per.filter((rs) => rs.length).map((rs) => mean(rs.map(fn))), fmt);
    const failed = runs.reduce((a, r) => a + (r.analysis as any[]).filter((x) => x.method === m && x.error).length, 0);
    md.push(
      `| ${m}${failed ? `（共 ${failed} 次失败）` : ''} | ${col((a) => a.water.precision, pct)} | ${col((a) => a.water.recall, pct)} | ${col((a) => a.water.f1, pct)} | ${col((a) => a.water.keyAsWater, pct)} | ${col((a) => a.highlights.coverage, pct)} | ${col((a) => a.highlights.precision, pct)} | ${col((a) => a.totals.calls, num(1))} | ${col((a) => a.totals.costUsd, num(4))} | ${col((a) => a.totals.wallSec, num(1))} |`
    );
  }
  md.push('');
}

const qaMethods = [...new Set(runs.flatMap((r) => (r.qa ?? []).map((q: any) => q.method)))] as string[];
if (qaMethods.length) {
  md.push('## 问答（每次运行先按问题平均）', '', '| 方法 | 得分 | 原词提问 | 换说法提问 | 视频没讲的 | 引用落在正确段 | 至少一处引用正确 | 每问调用 | 每问成本（$） | 每问耗时（s） |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const m of qaMethods) {
    const per = runs.map((r) => (r.qa as any[]).filter((q) => q.method === m));
    const col = (fn: (rows: any[]) => number, fmt: Fmt) => spread(per.filter((rs) => rs.length).map(fn), fmt);
    const style = (s: string) => (rows: any[]) => mean(rows.filter((q) => q.style === s).map((q) => q.score));
    md.push(
      `| ${m} | ${col((rows) => mean(rows.map((q) => q.score)), pct)} | ${col(style('lexical'), pct)} | ${col(style('paraphrase'), pct)} | ${col(style('absent'), pct)} | ${col((rows) => mean(rows.filter((q) => q.citationInGold !== null).map((q) => q.citationInGold)), pct)} | ${col((rows) => mean(rows.filter((q) => q.anyCitationHit !== null).map((q) => (q.anyCitationHit ? 1 : 0))), pct)} | ${col((rows) => mean(rows.map((q) => q.totals.calls)), num(1))} | ${col((rows) => mean(rows.map((q) => q.totals.costUsd)), num(4))} | ${col((rows) => mean(rows.map((q) => q.totals.wallSec)), num(1))} |`
    );
  }
  md.push('');
}

const out = path.join(path.dirname(files[0]), 'real-summary.md');
writeFileSync(out, md.join('\n'));
console.log(md.join('\n'));
