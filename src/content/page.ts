/**
 * The pages that play a video: the video page and the playlist player, which plays watch-later,
 * favourites and collections (/list/watchlater, /list/ml…, /list/<mid>) with the current video in
 * `?bvid=`. Both also come under a language prefix (/zh-Hans/video/…, /en/list/…).
 */
export const PLAYER_PAGES = ['https://www.bilibili.com/video/*', 'https://www.bilibili.com/*/video/*', 'https://www.bilibili.com/list/*', 'https://www.bilibili.com/*/list/*'];

const BVID = /^BV[0-9A-Za-z]{10}$/;

/** Read the current video identity from the URL; Bilibili is an SPA, so this is polled. */
export function readLocation(href = location.href): { bvid: string; page: number } | null {
  const url = new URL(href);
  const bvid = url.pathname.match(/\/video\/(BV[0-9A-Za-z]{10})/)?.[1] ?? (/^\/([\w-]+\/)?list\//.test(url.pathname) ? url.searchParams.get('bvid') : null);
  if (!bvid || !BVID.test(bvid)) return null;
  const p = Number(url.searchParams.get('p') ?? '1');
  return { bvid, page: Number.isFinite(p) && p > 0 ? Math.floor(p) : 1 };
}

/** The main player's <video>; ignores small preview/ad videos elsewhere on the page. */
export function findVideo(): HTMLVideoElement | null {
  let best: HTMLVideoElement | null = null;
  let bestArea = 0;
  for (const v of Array.from(document.querySelectorAll('video'))) {
    const r = v.getBoundingClientRect();
    const area = r.width * r.height;
    if (area > bestArea) {
      best = v;
      bestArea = area;
    }
  }
  return best;
}

/**
 * Bilibili's player container (it is what goes fullscreen) and its progress bar. Selectors are
 * the current "bpx" player's; when they stop matching, callers fall back to the <video>.
 */
export function findPlayer(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.bpx-player-container') ?? document.querySelector<HTMLElement>('#bilibili-player') ?? findVideo()?.parentElement ?? null;
}

export function findProgressBar(container: ParentNode = document): HTMLElement | null {
  return (
    container.querySelector<HTMLElement>('.bpx-player-progress-schedule-wrap') ??
    container.querySelector<HTMLElement>('.bpx-player-progress-schedule') ??
    container.querySelector<HTMLElement>('.bpx-player-progress')
  );
}

/**
 * Where the panel card goes: in the right column, just above the danmaku list, which puts its top
 * level with the top of the player. Falls back to the top of the right column; null when the page
 * has no right column at all (the panel then lives in a drawer inside the player).
 */
export function findCardSlot(): { parent: Element; before: Element | null } | null {
  const above = document.querySelector('.right-container-inner > .video-pod-above-modules') ?? document.querySelector('#danmukuBox');
  if (above?.parentElement) return { parent: above.parentElement, before: above };
  const column = document.querySelector('.right-container-inner') ?? document.querySelector('.right-container');
  if (!column) return null;
  const up = column.querySelector(':scope > .up-panel-container');
  return { parent: column, before: up ? up.nextElementSibling : column.firstElementChild };
}

/**
 * Where the player sits in the page layout. Scrolled past the player, Bilibili shrinks it into a
 * floating mini player in the bottom-right corner (`data-screen="mini"`, `position: fixed`) while
 * #bilibili-player keeps its place in the page; the layout question is about that place.
 */
export function playerLayoutBox(player: HTMLElement): Element {
  const mini = player.getAttribute('data-screen') === 'mini' && getComputedStyle(player).position === 'fixed';
  return (mini && player.closest('#bilibili-player')) || player;
}

/**
 * Whether the right column is actually beside the player. Decided from the layout rather than the
 * player's `data-screen` attribute: in wide mode, web fullscreen and fullscreen the player covers
 * or pushes away the column, and on the real site `data-screen` was seen to say "web" while the
 * page still showed the normal layout.
 */
export function columnBesidePlayer(player: Element | null, column: Element | null): boolean {
  if (!player || !column || document.fullscreenElement) return false;
  const p = player.getBoundingClientRect();
  const c = column.getBoundingClientRect();
  return c.width > 0 && p.width > 0 && c.left >= p.right - 1 && c.top < p.bottom && c.bottom > p.top;
}
