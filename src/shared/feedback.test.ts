import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { feedbackUrl } from './feedback';

describe('feedback link', () => {
  it('opens the bug template with the version filled in', () => {
    const url = new URL(feedbackUrl());
    expect(url.origin + url.pathname).toBe('https://github.com/Crisply2404/BilibiliDry/issues/new');
    expect(url.searchParams.get('template')).toBe('bug.yml');
    expect(url.searchParams.get('version')).toBe(pkg.version);
    expect(url.searchParams.has('page')).toBe(false);
  });

  it('adds a clean video link and the error from the page', () => {
    const url = new URL(feedbackUrl({ bvid: 'BV1httT6LEfy', page: 2, error: '这个视频没有字幕' }));
    expect(url.searchParams.get('page')).toBe('https://www.bilibili.com/video/BV1httT6LEfy?p=2');
    expect(url.searchParams.get('what')).toBe('这个视频没有字幕');
    expect(new URL(feedbackUrl({ bvid: 'BV1httT6LEfy', page: 1 })).searchParams.get('page')).toBe('https://www.bilibili.com/video/BV1httT6LEfy');
  });
});
