import { createRoot } from 'react-dom/client';
import '../../src/styles.css';
import { Dashboard } from '../../src/dashboard/Dashboard';
import { boot, videoPageUrl } from './boot';
import { DEMO_VIDEOS } from './videos';

void (async () => {
  await boot({ onOpenOptions: () => alert('装上扩展以后，这里会打开设置页：选模型服务、填 API Key。在线演示用的是录好的回应，这里不能改。') });
  createRoot(document.getElementById('root')!).render(
    <>
      <Dashboard />
      <a
        href={videoPageUrl(DEMO_VIDEOS[0].bvid)}
        style={{ position: 'fixed', left: 12, bottom: 12, zIndex: 50, padding: '6px 12px', borderRadius: 999, background: '#18191C', color: '#fff', fontSize: 12, textDecoration: 'none', boxShadow: '0 2px 8px rgba(0,0,0,.2)' }}
      >
        返回视频页
      </a>
    </>
  );
})();
