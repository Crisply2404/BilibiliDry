import { formatTime } from './transcript/captions';
import type { VideoInfo } from './types';

/**
 * 视频的基本信息，放在分析和问答提示词的开头。UP 主和联合投稿成员的名字
 * 让模型能把字幕里的称呼对上具体的人，摘要和回答里写清“谁做了什么”。
 */
export function videoHeader(video: Pick<VideoInfo, 'title' | 'durationSec' | 'owner' | 'staff'>): string {
  const people = video.staff?.length ? `\n参与者（联合投稿成员）：${video.staff.join('、')}` : '';
  return `视频标题：${video.title}\n时长：${formatTime(video.durationSec)}${video.owner ? `\nUP 主：${video.owner}` : ''}${people}`;
}
