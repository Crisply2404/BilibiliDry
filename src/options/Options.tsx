import { CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { findPreset, originPattern, PROVIDER_PRESETS } from '../core/llm/presets';
import { WATER_REASON_LABEL, WATER_REASONS } from '../core/types';
import { APP_VERSION, feedbackUrl } from '../shared/feedback';
import { send, type SpendDay, type SpendSummary } from '../shared/protocol';
import type { Settings } from '../shared/settings';
import { cx } from '../ui/components';
import { useSettings } from '../ui/hooks';

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="block text-[12px] text-slate-400">{hint}</span>}
    </label>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={cx('mt-0.5 h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors', checked ? 'bg-bili-pink' : 'bg-slate-300')}>
        <span className={cx('block h-4 w-4 rounded-full bg-white shadow transition-transform', checked && 'translate-x-4')} />
      </button>
      <span>
        <span className="block text-[13px] font-medium text-slate-700">{label}</span>
        {hint && <span className="block text-[12px] text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

/** Ask for access to the provider's origin. Must run inside the click handler (user gesture). */
async function requestOrigin(baseUrl: string): Promise<boolean> {
  const origin = originPattern(baseUrl);
  if (!origin) return false;
  if (await chrome.permissions.contains({ origins: [origin] })) return true;
  return chrome.permissions.request({ origins: [origin] });
}

/** 第一次用的人照着做就能拿到 DeepSeek 的 Key；价格见 api-docs.deepseek.com/zh-cn/quick_start/pricing */
function DeepSeekKeySteps({ open }: { open: boolean }) {
  const link = (href: string, text: string) => (
    <a className="mx-0.5 inline-flex items-center gap-0.5 text-bili-blue hover:underline" href={href} target="_blank" rel="noreferrer">
      {text}
      <ExternalLink className="h-3 w-3" />
    </a>
  );
  return (
    <details className="rounded-lg border border-slate-200 px-3 py-2 text-[12px] text-slate-600" open={open}>
      <summary className="cursor-pointer font-medium text-slate-700">还没有 Key？这样拿到</summary>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-relaxed">
        <li>打开{link('https://platform.deepseek.com/', 'DeepSeek 开放平台')}，注册一个账号并登录。</li>
        <li>
          在{link('https://platform.deepseek.com/top_up', '充值')}页面充值，页面要求实名认证就按提示完成。按我们评测里的用量，10 元够分析三百个以上十几分钟的视频；账号里有赠送余额时会先扣赠送的。
        </li>
        <li>打开{link('https://platform.deepseek.com/api_keys', 'API Keys')}页面，点“创建 API key”，把生成的 Key 复制下来。这个窗口关掉以后就看不到完整的 Key 了。</li>
        <li>把 Key 粘贴到下面的“API Key”框里，点“保存并测试”。看到“连接成功”就好了。</li>
      </ol>
    </details>
  );
}

const usd = (v: number) => `$${v < 0.01 && v > 0 ? v.toFixed(4) : v.toFixed(2)}`;

/** 今天和本月在模型上花了多少钱；只有知道价格的模型能算出钱数 */
function SpendView({ spend, limit }: { spend: SpendSummary; limit: number }) {
  const line = (label: string, d: SpendDay) => (
    <li>
      {label}：<b className="text-slate-800">{usd(d.usd)}</b>，调用模型 {d.pricedCalls + d.unpricedCalls} 次
      {d.unpricedCalls > 0 && <span className="text-slate-400">（其中 {d.unpricedCalls} 次用的模型不知道价格，没算进钱数）</span>}
    </li>
  );
  return (
    <section className="card space-y-2 p-5">
      <h2 className="text-[15px] font-semibold">花了多少钱</h2>
      <ul className="space-y-1 text-[13px] text-slate-600">
        {line('今天', spend.today)}
        {line('本月', spend.month)}
        <li>
          今天自动分析了 {spend.today.autoAnalyses} 个视频，每天上限 {limit} 个
        </li>
      </ul>
      <p className="text-[12px] text-slate-400">钱数按 DeepSeek 公布的价格估算（高峰时段按两倍算），实际以服务商后台的账单为准。</p>
    </section>
  );
}

/** 第一次安装时打开设置页会带上 ?welcome=1：先告诉用户卡片在哪、不配 Key 能用什么。 */
function Welcome() {
  return (
    <section className="card space-y-3 border-bili-pink/30 bg-bili-pink/5 p-5">
      <h2 className="text-[16px] font-semibold">装好了，接下来这样用</h2>
      <ol className="list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-slate-700">
        <li>
          打开任意一个 B 站视频，右边弹幕列表的上面会出现 <b>BilibiliDry 卡片</b>。浏览器右上角的 BilibiliDry 图标可以收起、展开它；宽屏和全屏时，点播放器右上角的按钮打开。
        </li>
        <li>
          <b>不配置也能用</b>：B 站给这个视频生成过 AI 总结的，卡片里直接显示总结和带时间的大纲；字幕可以导出成文件。
        </li>
        <li>
          想让它在进度条上标出广告和寒暄、一键跳过、回答你的问题，在下面选一个模型服务、填上 API Key。推荐 DeepSeek，一个十几分钟的视频分析一次约一分多钱。
        </li>
      </ol>
      <a className="btn-primary inline-flex" href="https://www.bilibili.com/" target="_blank" rel="noreferrer">
        去 B 站打开一个视频
      </a>
    </section>
  );
}

export function Options() {
  const welcome = new URLSearchParams(location.search).has('welcome');
  const [saved, save] = useSettings();
  const [draft, setDraft] = useState<Settings | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err' | 'busy'; text: string } | null>(null);
  const [stats, setStats] = useState<{ videos: number; vectors: number; traces: number; chats: number } | null>(null);

  useEffect(() => {
    if (saved && !draft) setDraft(saved);
  }, [saved, draft]);
  const [spend, setSpend] = useState<SpendSummary | null>(null);
  useEffect(() => {
    send<typeof stats>({ type: 'GET_STATS' }).then(setStats).catch(() => undefined);
    void send<SpendSummary>({ type: 'GET_SPEND' }).then(setSpend);
  }, []);

  if (!draft) return <div className="p-10 text-slate-400">加载中…</div>;
  const preset = findPreset(draft.provider);
  const set = (patch: Partial<Settings>) => setDraft({ ...draft, ...patch });
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const choosePreset = (id: string) => {
    const p = findPreset(id);
    if (!p) return;
    set({ provider: id, baseUrl: p.baseUrl || draft.baseUrl, model: p.model || draft.model, embeddingModel: p.embeddingModel ?? '' });
  };

  const saveAndTest = async () => {
    setStatus({ kind: 'busy', text: '正在保存并测试连接…' });
    try {
      const granted = await requestOrigin(draft.baseUrl);
      if (!granted) throw new Error('没有获得访问该接口地址的权限');
      await save(draft);
      const r = await send<{ model: string; latencyMs: number; embedding?: string }>({ type: 'TEST_CONNECTION' });
      setStatus({ kind: 'ok', text: `连接成功：${r.model}，${r.latencyMs}ms${r.embedding ? `；Embedding：${r.embedding}` : ''}` });
    } catch (err) {
      setStatus({ kind: 'err', text: String((err as Error).message) });
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-10">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">
            Bilibili<span className="text-bili-pink">Dry</span> 设置
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">B 站自己的 AI 总结不用配置就能看；配置一个模型后，还能标出注水、一键跳过、向视频和整个知识库提问。</p>
          <p className="mt-1 text-[12px] text-slate-400">
            版本 {APP_VERSION}
            <a className="ml-3 text-bili-blue hover:underline" href={feedbackUrl()} target="_blank" rel="noreferrer">
              反馈问题
            </a>
          </p>
        </div>
        <button className="btn-outline" onClick={() => void send({ type: 'OPEN_DASHBOARD' })}>
          打开知识库
        </button>
      </header>

      {welcome && <Welcome />}

      <section className="card space-y-4 p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <KeyRound className="h-4 w-4 text-bili-pink" /> 模型服务
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PROVIDER_PRESETS.map((p) => (
            <button key={p.id} className={cx('rounded-lg border px-2 py-2 text-[12px]', draft.provider === p.id ? 'border-bili-pink bg-bili-pink/5 font-medium text-bili-pink' : 'border-slate-200 hover:border-slate-300')} onClick={() => choosePreset(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        {preset?.note && <p className="text-[12px] text-slate-500">{preset.note}</p>}
        {preset && !preset.verified && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
            未验证：这家服务没有在真实 B 站视频上跑过我们的评测，能连上就能用，但注水识别和问答的效果没有数据。评测过的是 DeepSeek。
          </p>
        )}
        {draft.provider === 'deepseek' && <DeepSeekKeySteps open={!saved?.apiKey} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="接口地址（Base URL）" hint="OpenAI 兼容接口">
            <input className="input" value={draft.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} placeholder="https://api.example.com/v1" />
          </Field>
          <Field
            label="API Key"
            hint={
              preset?.keyUrl ? (
                <a className="inline-flex items-center gap-0.5 text-bili-blue hover:underline" href={preset.keyUrl} target="_blank" rel="noreferrer">
                  去 {preset.label.replace('（推荐）', '')} 获取 <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                '本地模型可留空'
              )
            }
          >
            <div className="relative">
              <input className="input pr-9" type={showKey ? 'text' : 'password'} value={draft.apiKey} onChange={(e) => set({ apiKey: e.target.value })} placeholder="sk-..." autoComplete="off" />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" onClick={() => setShowKey(!showKey)}>
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Field label="模型" hint="整片分析和问答都用它；需要能一次读完整个视频的字幕（上下文越长越好）">
            <input className="input" list="bdry-models" value={draft.model} onChange={(e) => set({ model: e.target.value })} />
            <datalist id="bdry-models">
              {(preset?.models ?? [preset?.model ?? '']).filter(Boolean).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          {preset?.reasoningStyle && (
            <Field label="思考深度" hint="关闭最快最便宜；开得越深越慢、输出越贵">
              <select className="input" value={draft.reasoning} onChange={(e) => set({ reasoning: e.target.value as Settings['reasoning'] })}>
                <option value="off">关闭（推荐）</option>
                <option value="low">浅</option>
                <option value="high">深</option>
              </select>
            </Field>
          )}
          <Field label="Embedding 模型（可选）" hint="只影响知识库搜索：填了会在关键词检索之外再加语义检索；留空只用关键词">
            <input className="input" value={draft.embeddingModel} onChange={(e) => set({ embeddingModel: e.target.value })} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" onClick={saveAndTest} disabled={status?.kind === 'busy'}>
            {status?.kind === 'busy' && <Loader2 className="h-4 w-4 animate-spin" />}保存并测试
          </button>
          {status && (
            <span className={cx('flex items-center gap-1 text-[12px]', status.kind === 'ok' ? 'text-emerald-600' : status.kind === 'err' ? 'text-red-600' : 'text-slate-500')}>
              {status.kind === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : status.kind === 'err' ? <XCircle className="h-4 w-4" /> : null}
              {status.text}
            </span>
          )}
        </div>
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-[15px] font-semibold">观看体验</h2>
        <Toggle checked={draft.autoAnalyze} onChange={(v) => set({ autoAnalyze: v })} label="播放后自动分析" hint="默认关闭：想分析哪个视频，就在卡片里点“分析这个视频”。打开后，没分析过的视频播放满 10 秒就自动开始分析，一个十几分钟的视频约一分多钱" />
        {draft.autoAnalyze && (
          <label className="flex items-center gap-2 pl-12 text-[13px] text-slate-700">
            每天最多自动分析
            <input
              className="input !w-20 !py-1 text-center"
              type="number"
              min={1}
              max={1000}
              value={draft.autoAnalyzeDailyLimit}
              onChange={(e) => set({ autoAnalyzeDailyLimit: Math.min(1000, Math.max(1, Math.floor(Number(e.target.value) || 1))) })}
            />
            个视频
            <span className="text-[12px] text-slate-400">到了就不再自动开始，手动点“分析这个视频”不受影响</span>
          </label>
        )}
        <Toggle checked={draft.autoSkip} onChange={(v) => set({ autoSkip: v })} label="自动跳过注水" hint="播放到下面勾选的类型时自动跳过，屏幕底部会出现“撤销”" />
        <div className="flex flex-wrap gap-2 pl-12">
          {WATER_REASONS.map((r) => {
            const on = draft.skipReasons.includes(r);
            return (
              <button key={r} className={cx('chip !px-3 !py-1 !text-[12px]', on ? 'bg-bili-pink text-white' : 'bg-slate-100 text-slate-500')} onClick={() => set({ skipReasons: on ? draft.skipReasons.filter((x) => x !== r) : [...draft.skipReasons, r] })}>
                {WATER_REASON_LABEL[r]}
              </button>
            );
          })}
        </div>
        <Toggle checked={draft.showOnProgress} onChange={(v) => set({ showOnProgress: v })} label="在 B 站进度条上标出干货和注水" hint="没分析过的视频会标出 B 站 AI 总结的章节位置" />
      </section>

      {spend && <SpendView spend={spend} limit={saved?.autoAnalyzeDailyLimit ?? draft.autoAnalyzeDailyLimit} />}

      <section className="card space-y-4 p-5">
        <h2 className="text-[15px] font-semibold">高级</h2>
        <Toggle checked={draft.developerMode} onChange={(v) => set({ developerMode: v })} label="开发者模式" hint="在卡片和工作台显示每次分析、问答的调用记录：耗时、token、缓存命中、费用、错误" />
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <ShieldCheck className="h-4 w-4 text-emerald-500" /> 隐私与数据
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-[13px] text-slate-600">
          <li>没有服务器。字幕和问题只会发给你在上面填写的模型服务。</li>
          <li>API Key、分析结果、对话记录都只保存在本机浏览器（chrome.storage 与 IndexedDB）。</li>
          <li>读取字幕和 B 站 AI 总结时会带上你的 B 站登录状态，只用于请求 B 站自己的接口，每个视频只请求一次并缓存。</li>
          <li>
            完整说明见
            <a className="mx-1 text-bili-blue hover:underline" href="https://github.com/Crisply2404/BilibiliDry/blob/main/PRIVACY.md" target="_blank" rel="noreferrer">
              隐私政策
            </a>
            。
          </li>
        </ul>
        <div className="flex items-center gap-3 text-[12px] text-slate-500">
          {stats && (
            <span>
              已保存 {stats.videos} 个视频、{stats.vectors} 条向量、{stats.chats} 段对话、{stats.traces} 条调用记录
            </span>
          )}
          <button
            className="btn-ghost !text-red-600"
            onClick={async () => {
              if (!confirm('删除所有本地分析结果、对话和记录？此操作不可撤销（设置和 Key 会保留）。')) return;
              await send({ type: 'CLEAR_ALL' });
              setStats(await send({ type: 'GET_STATS' }));
            }}
          >
            清空本地数据
          </button>
        </div>
      </section>

      {dirty && (
        <div className="sticky bottom-4 flex justify-end">
          <div className="flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2 text-[13px] text-white shadow-lg">
            有未保存的修改
            <button className="btn-ghost !text-white/70 hover:!bg-white/10" onClick={() => setDraft(saved)}>
              撤销
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                const providerKeys: Array<keyof Settings> = ['baseUrl', 'apiKey', 'model', 'embeddingModel'];
                if (saved && providerKeys.some((k) => draft[k] !== saved[k])) void saveAndTest();
                else void save(draft);
              }}
            >
              保存
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
