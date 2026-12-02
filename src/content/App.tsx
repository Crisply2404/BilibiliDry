import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Panel } from '../panel/Panel';
import { send, type AutoAnalyzeResult, type TabCommand, type VideoBundle } from '../shared/protocol';
import { isConfigured, type Settings } from '../shared/settings';
import { useSettings, useVideo } from '../ui/hooks';
import { cardHost, playerHost, useHosts } from './hosts';
import { findVideo } from './page';
import { PlayerLayer, useLocation, usePlayback } from './PlayerLayer';

const COLLAPSED_KEY = 'ui.cardCollapsed';
/** 在这个页面上累计播放满这么多秒，才自动分析：只点开看一眼就关掉的视频不花钱。 */
const AUTO_ANALYZE_AFTER_SEC = 10;

/**
 * 设置里打开“自动分析”且配好模型时，从没分析过的视频播放满 10 秒后自动开始分析。
 * 分析过、正在分析、或者用户停止过的视频都不会自动再跑。今天自动分析的视频数到了设置的上限，
 * 就不再自动开始，返回上限给卡片说明。
 */
function useAutoAnalyze({ videoId, bundle, settings, time, paused, setBundle }: { videoId: string | null; bundle: VideoBundle | null; settings: Settings | null; time: number; paused: boolean; setBundle: (fn: (b: VideoBundle | null) => VideoBundle | null) => void }): number | null {
  const played = useRef(0);
  const last = useRef<number | null>(null);
  const started = useRef(false);
  const [limited, setLimited] = useState<number | null>(null);

  useEffect(() => {
    played.current = 0;
    last.current = null;
    started.current = false;
    setLimited(null);
  }, [videoId]);

  useEffect(() => {
    const prev = last.current;
    last.current = time;
    if (paused || prev === null) return;
    const step = time - prev;
    if (step > 0 && step < 2) played.current += step;
  }, [time, paused]);

  const video = bundle?.video;
  const eligible = Boolean(settings?.autoAnalyze && isConfigured(settings) && video && bundle && bundle.segments.length === 0 && !bundle.job);
  useEffect(() => {
    if (!eligible || started.current || played.current < AUTO_ANALYZE_AFTER_SEC || !video) return;
    started.current = true;
    void send<AutoAnalyzeResult>({ type: 'AUTO_ANALYZE', bvid: video.bvid, page: video.page }).then((r) => {
      if ('limit' in r) setLimited(r.limit);
      else setBundle((b) => (b ? { ...b, job: r.job } : b));
    });
  }, [eligible, time, video, setBundle]);

  return limited;
}

/**
 * One React tree for the whole page, so the player layer and the panel share the video state.
 * The panel is a card in the right column when that column is beside the player, and a drawer
 * inside the player when it is not (wide mode, web fullscreen, fullscreen).
 */
export function App() {
  const hosts = useHosts();
  const loc = useLocation();
  const { video, time, paused } = usePlayback();
  const [settings] = useSettings();
  const [videoId, setVideoId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const { bundle, setBundle, traces } = useVideo(videoId);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mode = hosts.card ? 'card' : 'drawer';

  useEffect(() => {
    void chrome.storage.local.get(COLLAPSED_KEY).then((r) => setCollapsed(Boolean(r[COLLAPSED_KEY])));
  }, []);
  const setCollapsedSaved = useCallback((v: boolean) => {
    setCollapsed(v);
    void chrome.storage.local.set({ [COLLAPSED_KEY]: v });
  }, []);

  useEffect(() => {
    setVideoId(null);
    setResolveError(null);
    if (!loc) return;
    send<VideoBundle>({ type: 'RESOLVE_VIDEO', bvid: loc.bvid, page: loc.page })
      .then((b) => {
        setVideoId(b.video?.videoId ?? null);
        setBundle(b);
      })
      .catch((err) => setResolveError(String((err as Error).message ?? err)));
  }, [loc?.bvid, loc?.page]); // eslint-disable-line react-hooks/exhaustive-deps

  const autoLimit = useAutoAnalyze({ videoId, bundle, settings, time, paused, setBundle });

  // Leaving drawer mode (back to normal) closes the drawer; the card takes over.
  useEffect(() => {
    if (mode === 'card') setDrawerOpen(false);
  }, [mode]);

  const seek = useCallback((t: number) => {
    const v = findVideo();
    if (!v) return;
    v.currentTime = Math.max(0, t);
    if (v.paused) void v.play().catch(() => undefined);
  }, []);

  const seekAny = useCallback(
    (t: number, bvid?: string) => {
      if (bvid && loc && bvid !== loc.bvid) void send({ type: 'SEEK', bvid, page: 1, time: t });
      else seek(t);
    },
    [loc, seek]
  );

  /** The player's entry button: show the panel wherever it currently lives. */
  const reveal = useCallback(() => {
    if (mode === 'drawer') return setDrawerOpen((o) => !o);
    setCollapsedSaved(false);
    requestAnimationFrame(() => cardHost.host.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  }, [mode, setCollapsedSaved]);

  /** The toolbar button: open or close it. */
  const toggle = useCallback(() => {
    if (mode === 'drawer') return setDrawerOpen((o) => !o);
    if (collapsed) reveal();
    else setCollapsedSaved(true);
  }, [mode, collapsed, reveal, setCollapsedSaved]);

  useEffect(() => {
    const on = (m: TabCommand, _s: unknown, reply: (r: unknown) => void) => {
      if (m?.type === 'SEEK_TO') seek(m.time);
      if (m?.type === 'TOGGLE_PANEL') {
        toggle();
        reply(true);
      }
    };
    chrome.runtime.onMessage.addListener(on);
    return () => chrome.runtime.onMessage.removeListener(on);
  }, [seek, toggle]);

  if (!loc) return null;
  const panel = (variant: 'card' | 'drawer') => (
    <Panel
      bvid={loc.bvid}
      videoId={videoId}
      bundle={bundle}
      setBundle={setBundle}
      traces={traces}
      settings={settings}
      resolveError={resolveError}
      autoLimit={autoLimit}
      time={time}
      onSeek={seekAny}
      variant={variant}
      height={hosts.playerHeight}
      collapsed={variant === 'card' && collapsed}
      onToggle={variant === 'card' ? () => setCollapsedSaved(!collapsed) : () => setDrawerOpen(false)}
    />
  );

  return (
    <>
      {hosts.player &&
        createPortal(
          <>
            <PlayerLayer bundle={bundle} settings={settings} video={video} time={time} paused={paused} seek={seek} drawerOpen={mode === 'drawer' && drawerOpen} onOpenPanel={reveal} />
            {mode === 'drawer' && drawerOpen && (
              <div
                data-bdry-drawer=""
                className="pointer-events-auto absolute right-0 top-0 w-[420px] max-w-[45%]"
                style={{ bottom: hosts.controlsHeight }}
                onKeyDown={(e) => e.key === 'Escape' && setDrawerOpen(false)}
              >
                {panel('drawer')}
              </div>
            )}
          </>,
          playerHost.mount
        )}
      {mode === 'card' && createPortal(panel('card'), cardHost.mount)}
    </>
  );
}
