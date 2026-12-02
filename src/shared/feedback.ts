import { version } from '../../package.json';

export const APP_VERSION = version;

const ISSUES = 'https://github.com/Crisply2404/BilibiliDry/issues/new';

/**
 * 打开仓库里“问题反馈”模板的地址（.github/ISSUE_TEMPLATE/bug.yml），预先填好版本号；
 * 在视频页上出错时再填上视频地址和错误信息。视频地址只留 BV 号和分 P，不带 B 站加在链接里的来源参数。
 */
export function feedbackUrl(context: { bvid?: string; page?: number; error?: string } = {}): string {
  const q = new URLSearchParams({ template: 'bug.yml', version: APP_VERSION });
  if (context.bvid) q.set('page', `https://www.bilibili.com/video/${context.bvid}${context.page && context.page > 1 ? `?p=${context.page}` : ''}`);
  if (context.error) q.set('what', context.error);
  return `${ISSUES}?${q}`;
}
