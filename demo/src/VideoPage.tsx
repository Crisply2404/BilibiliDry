import { Maximize, Minimize, Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatTime } from '../../src/core/transcript/captions';
import { send, type VideoBundle } from '../../src/shared/protocol';
import { useSettings } from '../../src/ui/hooks';
import { SITE_BASE, videoPageUrl } from './boot';
import { clearDemoStorage } from './chromeShim';
import { DEMO_VIDEOS, UPLOADER, type DemoVideo } from './videos';

const REPO = 'https://github.com/Crisply2404/BilibiliDry';
const media = (p: string) => new URL(p, SITE_BASE).href;

/**
 * A player with the same class names as Bilibili's ("bpx-player-…"), inside #bilibili-player like
 * on the real page, so the extension's real player layer finds the container and draws onto this
 * progress bar. Its web fullscreen covers the window like Bilibili's, and the panel moves into a
 * drawer exactly as it would there.
 */
function DemoPlayer({ video }: { video: DemoVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [web, setWeb] = useState(false);
  const duration = video.built.video.durationSec;
  const caption = useMemo(() => video.built.lines.find((l) => time >= l.from && time <= l.to + 0.2)?.text ?? '', [time, video]);

  useEffect(() => {
    const t = Number(new URLSearchParams(location.search).get('t'));
    const el = ref.current;
    if (!el || !Number.isFinite(t) || t <= 0) return;
    const go = () => {
      el.currentTime = t;
      void el.play().catch(() => undefined);
    };
    if (el.readyState >= 1) go();
    else el.addEventListener('loadedmetadata', go, { once: true });
  }, []);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };

  return (
    <div id="bilibili-player" className="player-slot">
      <div className={`bpx-player-container player ${web ? 'web' : ''}`} data-screen={web ? 'web' : 'normal'}>
        <video
          ref={ref}
          src={media(video.media)}
          poster={media(video.cover)}
          playsInline
          muted
          preload="metadata"
          onClick={toggle}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onSeeked={(e) => setTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        {caption && <div className="caption">{caption}</div>}
        <div className="controls">
          <button className="play" onClick={toggle} aria-label={playing ? '暂停' : '播放'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div
            className="bpx-player-progress-wrap progress-wrap"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              if (ref.current) ref.current.currentTime = ((e.clientX - r.left) / r.width) * duration;
            }}
          >
            <div className="bpx-player-progress">
              <div className="bpx-player-progress-schedule-wrap schedule">
                <div className="played" style={{ width: `${(time / Math.max(1, duration)) * 100}%` }} />
              </div>
            </div>
          </div>
          <span className="time">
            {formatTime(time)} / {formatTime(duration)}
          </span>
          <button className="play" onClick={() => setWeb((w) => !w)} aria-label={web ? '退出网页全屏' : '网页全屏'} title={web ? '退出网页全屏' : '网页全屏'}>
            {web ? <Minimize size={17} /> : <Maximize size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Whether the extension has analysed a video yet, polled from its background. */
function useAnalysed(v: DemoVideo): 'none' | 'running' | 'done' {
  const [status, setStatus] = useState<'none' | 'running' | 'done'>('none');
  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const b = await send<VideoBundle>({ type: 'GET_VIDEO', videoId: `${v.bvid}_${v.cid}` });
        if (stop) return;
        const running = b.job && ['queued', 'fetching', 'running'].includes(b.job.status);
        setStatus(running ? 'running' : b.segments.length ? 'done' : 'none');
      } catch {
        // background still starting
      }
    };
    void poll();
    const t = setInterval(poll, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [v]);
  return status;
}

const DISMISSED = 'bdry-demo:guides';
function readDismissed(): string[] {
  return JSON.parse(sessionStorage.getItem(DISMISSED) ?? '[]') as string[];
}

/**
 * The two hints a first-time visitor gets: where to start the analysis, and where the skip button
 * will show up. Each points at the real element and goes away when closed.
 */
function Guide({ id, target, side, children }: { id: string; target: () => DOMRect | null; side: 'left' | 'top'; children: ReactNode }) {
  const [dismissed, setDismissed] = useState(() => readDismissed().includes(id));
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (dismissed) return;
    const tick = () => setRect(target());
    tick();
    const t = setInterval(tick, 300);
    return () => clearInterval(t);
  }, [dismissed, target]);
  if (dismissed || !rect || rect.width === 0) return null;
  const close = () => {
    setDismissed(true);
    sessionStorage.setItem(DISMISSED, JSON.stringify([...readDismissed(), id]));
  };
  const style = side === 'left' ? { top: rect.top + 44, left: rect.left - 292 } : { top: rect.bottom - 150, left: rect.right - 300 };
  return (
    <div className={`guide guide-${side}`} style={style} data-guide={id}>
      <div>{children}</div>
      <button onClick={close} aria-label="知道了">
        <X size={14} />
      </button>
    </div>
  );
}

export function VideoPage({ video }: { video: DemoVideo }) {
  const [settings, save] = useSettings();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const status = Object.fromEntries(DEMO_VIDEOS.map((v) => [v.bvid, useAnalysed(v)])) as Record<string, ReturnType<typeof useAnalysed>>;
  const { title } = video.built.video;
  const cardRect = useMemo(() => () => document.getElementById('bilibilidry-card')?.getBoundingClientRect() ?? null, []);
  const playerRect = useMemo(() => () => document.querySelector('.bpx-player-container')?.getBoundingClientRect() ?? null, []);

  useEffect(() => {
    const open = () => setOptionsOpen(true);
    window.addEventListener('bdry-demo:options', open);
    return () => window.removeEventListener('bdry-demo:options', open);
  }, []);

  const reset = async () => {
    if (!confirm('清空这个在线演示里的分析结果、对话和设置，回到刚打开时的样子？')) return;
    await send({ type: 'CLEAR_ALL' }).catch(() => undefined);
    clearDemoStorage();
    sessionStorage.removeItem(DISMISSED);
    location.href = videoPageUrl(video.bvid);
  };

  return (
    <div className="demo">
      <header className="topbar">
        <a className="brand" href={videoPageUrl(video.bvid)}>
          <img src={media('icons/icon32.png')} alt="" />
          Bilibili<span>Dry</span>
        </a>
        <p className="banner">在线演示：扩展的代码原样运行，B 站接口和模型换成了录好的回应。</p>
        <nav>
          <a href={media('dashboard.html')} target="_blank" rel="noreferrer">
            知识库工作台
          </a>
          <a href={`${REPO}/releases`} target="_blank" rel="noreferrer">
            安装扩展
          </a>
          <a href={REPO} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <button onClick={() => void reset()}>重置</button>
        </nav>
      </header>

      <div className="layout">
        <main className="page">
          <section className="meta">
            <h1>{title}</h1>
            <div className="meta-row">
              <span>▶ {video.page.views}</span>
              <span>弹 {video.page.danmakuCount}</span>
              <span>{video.page.date}</span>
            </div>
          </section>

          <DemoPlayer video={video} />

          <div className="toolbar">
            <label className="toggle">
              <input type="checkbox" checked={Boolean(settings?.autoSkip)} disabled={!settings} onChange={(e) => void save({ autoSkip: e.target.checked })} />
              播放到广告、寒暄、重复时自动跳过
            </label>
          </div>

          <section className="desc">
            <p>{video.page.desc}</p>
            <div className="tags">
              {video.page.tags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </section>
        </main>

        {/* Bilibili's right column, with the class names the content script looks for. */}
        <aside className="right-container">
          <div className="right-container-inner">
            <div className="up-panel-container">
              <img className="up-avatar" src={media('media/avatar.png')} alt="" />
              <span className="up-info">
                <span className="up-name">{UPLOADER.name}</span>
                <span className="up-sign">{UPLOADER.sign}</span>
                <span className="up-follow">
                  <span className="follow-btn">+ 关注 {UPLOADER.fans}</span>
                </span>
              </span>
            </div>
            <div className="video-pod-above-modules">
              <div id="danmukuBox" className="danmaku-box">
                <div className="danmaku-head">
                  弹幕列表<span>{video.page.danmakuCount}</span>
                </div>
                <ul>
                  {video.page.danmaku.map((d) => (
                    <li key={`${d.time}-${d.text}`}>
                      <span className="d-time">{formatTime(d.time)}</span>
                      <span className="d-text">{d.text}</span>
                      <span className="d-sent">{d.sent}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <section className="next">
              <div className="next-head">
                合集 · 前端踩坑笔记<span>{DEMO_VIDEOS.length}</span>
              </div>
              {DEMO_VIDEOS.map((v) => {
                const current = v.bvid === video.bvid;
                const body = (
                  <>
                    <span className="next-thumb" style={{ backgroundImage: `url(${media(v.cover)})` }}>
                      <span>{formatTime(v.built.video.durationSec)}</span>
                    </span>
                    <span className="next-body">
                      <span className="next-title">{v.built.video.title}</span>
                      <span className="muted">{current ? '正在播放' : `${v.page.views} 播放`}</span>
                    </span>
                  </>
                );
                return (
                  <div key={v.bvid} className={`next-item ${current ? 'current' : ''}`}>
                    {current ? (
                      <div className="next-card">{body}</div>
                    ) : (
                      <a className="next-card" href={videoPageUrl(v.bvid)}>
                        {body}
                      </a>
                    )}
                    {!current && (
                      <div className="next-status muted">
                        {status[v.bvid] === 'done' ? (
                          'BilibiliDry 已分析，可以在卡片的“知识库”里一起搜、一起问'
                        ) : status[v.bvid] === 'running' ? (
                          'BilibiliDry 正在后台分析…'
                        ) : (
                          <button className="linkish" onClick={() => void send({ type: 'ANALYZE', bvid: v.bvid, page: 1 }).catch(() => undefined)}>
                            用 BilibiliDry 在后台分析这一期
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        </aside>
      </div>

      {status[video.bvid] === 'none' && (
        <Guide id="analyze" target={cardRect} side="left">
          点右边卡片里的“分析这个视频”，模型会读完整个视频，把干货和注水标在进度条上。
        </Guide>
      )}
      {status[video.bvid] === 'done' && (
        <Guide id="skip" target={playerRect} side="top">
          播放到开场寒暄和广告时，播放器右下角会出现“跳过”，点一下就到下一段干货。
        </Guide>
      )}

      {optionsOpen && (
        <div className="modal" role="dialog" aria-modal="true" onClick={() => setOptionsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>设置</h3>
            <p>装上扩展以后，这里会打开设置页：选一个模型服务（推荐 DeepSeek），填上 API Key，点“保存并测试”。Key 只保存在你自己的浏览器里。</p>
            <p className="muted">在线演示用的是录好的回应，这里不能改。</p>
            <div className="modal-actions">
              <a className="btn" href={`${REPO}/releases`} target="_blank" rel="noreferrer">
                安装扩展
              </a>
              <button className="btn primary" onClick={() => setOptionsOpen(false)}>
                知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
