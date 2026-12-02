import { traceTotals, type Trace } from '../core/trace/tracer';
import type { SpendDay, SpendSummary } from '../shared/protocol';

/**
 * 每天花了多少钱、调了几次模型、自动分析了几个视频，按本地日期记在 chrome.storage.local 里。
 * 调用记录（traces）只留最近 300 条，算不出整月的花费，所以另记这一份。
 * 只有知道价格的模型（见 core/llm/pricing.ts）能算出钱数，其他模型的调用单独计数。
 */
const KEY = 'spend.v1';
const KEEP_DAYS = 400;

type Ledger = Record<string, SpendDay>;

const empty = (): SpendDay => ({ usd: 0, pricedCalls: 0, unpricedCalls: 0, promptTokens: 0, completionTokens: 0, autoAnalyses: 0 });

/** 本地日期，形如 2026-12-03 */
export function dayKey(at = new Date()): string {
  return at.toLocaleDateString('sv');
}

async function load(): Promise<Ledger> {
  return ((await chrome.storage.local.get(KEY))[KEY] as Ledger | undefined) ?? {};
}

// Service worker 里同时有几个视频在分析时，读改写要排队，不然后写的会盖掉先写的
let queue: Promise<unknown> = Promise.resolve();
function update<T>(fn: (ledger: Ledger, today: SpendDay) => T): Promise<T> {
  const run = queue.then(async () => {
    const ledger = await load();
    const key = dayKey();
    const today = (ledger[key] ??= empty());
    const out = fn(ledger, today);
    const cutoff = dayKey(new Date(Date.now() - KEEP_DAYS * 86400_000));
    for (const k of Object.keys(ledger)) if (k < cutoff) delete ledger[k];
    await chrome.storage.local.set({ [KEY]: ledger });
    return out;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** 一次分析或问答结束后，把它的模型调用记进今天 */
export function recordTrace(trace: Trace): Promise<void> {
  const llm = trace.spans.filter((s) => s.kind === 'llm');
  const totals = traceTotals(trace);
  return update((_ledger, today) => {
    today.usd += totals.costUsd;
    today.pricedCalls += llm.filter((s) => s.attrs.costUsd !== undefined).length;
    today.unpricedCalls += llm.filter((s) => s.attrs.costUsd === undefined).length;
    today.promptTokens += totals.promptTokens;
    today.completionTokens += totals.completionTokens;
  });
}

/** 今天自动分析的次数还没到上限就占一个名额并返回 true；到了返回 false */
export function takeAutoAnalysis(limit: number): Promise<boolean> {
  return update((_ledger, today) => {
    if (today.autoAnalyses >= limit) return false;
    today.autoAnalyses += 1;
    return true;
  });
}

export async function spendSummary(): Promise<SpendSummary> {
  const ledger = await load();
  const today = dayKey();
  const month = today.slice(0, 7);
  const sum = (days: SpendDay[]) => days.reduce((a, d) => ({ usd: a.usd + d.usd, pricedCalls: a.pricedCalls + d.pricedCalls, unpricedCalls: a.unpricedCalls + d.unpricedCalls, promptTokens: a.promptTokens + d.promptTokens, completionTokens: a.completionTokens + d.completionTokens, autoAnalyses: a.autoAnalyses + d.autoAnalyses }), empty());
  return {
    today: ledger[today] ?? empty(),
    month: sum(Object.entries(ledger).filter(([k]) => k.startsWith(month)).map(([, d]) => d))
  };
}
