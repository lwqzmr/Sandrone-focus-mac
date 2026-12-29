import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  Clock,
  Cog,
  Download,
  ListTodo,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import workshopIcon from './assets/workshop-icon.png';
import { ClockworkEtching } from './components/ClockworkEtching';
import { ManualModal } from './components/ManualModal';
import { AnalysisPage } from './pages/AnalysisPage';
import { BoardPage } from './pages/BoardPage';
import { CityPage } from './pages/CityPage';
import { HomePage } from './pages/HomePage';
import { ReportsPage } from './pages/ReportsPage';
import { ReviewPage } from './pages/ReviewPage';
import { SchedulePage } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import { AppProvider, formatHMS, useApp, type NavTab } from './store/appStore';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: '自习', icon: <Clock size={20} /> },
  { id: 'board', label: '任务', icon: <ListTodo size={20} /> },
  { id: 'schedule', label: '日程', icon: <Calendar size={20} /> },
  { id: 'analysis', label: '分析', icon: <BarChart3 size={20} /> },
  { id: 'city', label: '机械城', icon: <Building2 size={20} /> },
  { id: 'review', label: '复盘', icon: <RotateCcw size={20} /> },
];

const Shell: React.FC = () => {
  const {
    data,
    nav,
    setNav,
    setShowManual,
    phase,
    targetMinutes,
    countUp,
    elapsedSeconds,
    activeNudge,
    dismissNudge,
    allowCurrentPage,
    flagCurrentPage,
    triggerHideToTray,
  } = useApp();

  const [railExpanded, setRailExpanded] = useState(false);

  const isRunning = phase === 'focus' || phase === 'paused' || phase === 'break';
  const miniClock = countUp
    ? formatHMS(elapsedSeconds)
    : formatHMS(Math.max(0, targetMinutes * 60 - elapsedSeconds));

  const renderPage = () => {
    switch (nav) {
      case 'home':
        return <HomePage />;
      case 'board':
        return <BoardPage />;
      case 'schedule':
        return <SchedulePage />;
      case 'analysis':
        return <AnalysisPage />;
      case 'city':
        return <CityPage />;
      case 'review':
        return <ReviewPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <div className="app-shell">
      {/* Left Navigation Rail matching MainWindow.xaml */}
      <aside className={`sidebar-rail ${railExpanded ? 'expanded' : ''}`}>
        <div>
          <div
            className="rail-brand"
            onClick={() => setRailExpanded((e) => !e)}
            title={railExpanded ? '收起侧边栏' : '展开侧边栏'}
          >
            <img src={workshopIcon} alt="工坊徽章" className="rail-logo" />
            {railExpanded && (
              <div className="rail-brand-text">
                <span className="rail-brand-title">工坊自习室</span>
                <span className="rail-brand-sub">S A N D R O N E</span>
              </div>
            )}
          </div>

          <nav className="rail-nav-list" aria-label="主导航">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                className={`rail-btn ${nav === item.id || (nav === 'reports' && item.id === 'home') ? 'active' : ''}`}
                onClick={() => setNav(item.id)}
                title={item.label}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <ClockworkEtching className="rail-etching" />

        <div className="rail-bottom">
          {isRunning && (
            <button className="rail-meter clock" onClick={() => setNav('home')} title="回到当前专注">
              {miniClock}
            </button>
          )}
          <button className="rail-meter gears" onClick={() => setNav('city')} title="可用齿轮 · 进入机械城">
            <Cog size={14} />
            <span>{data.city.gears}</span>
          </button>

          <div className="rail-divider" />

          <button
            className="rail-btn"
            style={{ height: 42 }}
            onClick={() => setShowManual(true)}
            title="打开使用说明书"
          >
            <BookOpen size={18} />
            <span>说明书</span>
          </button>
          <button
            className={`rail-btn ${nav === 'settings' ? 'active' : ''}`}
            style={{ height: 44 }}
            onClick={() => setNav('settings')}
            title="设置、监督规则与语音"
          >
            <Settings size={18} />
            <span>设置</span>
          </button>
          <button
            className="rail-btn"
            style={{ height: 42 }}
            onClick={triggerHideToTray}
            title="收起到 macOS 顶部菜单栏"
          >
            <Download size={18} />
            <span>收起</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="workspace-main">
        <div className={`workspace-scroll ${nav === 'city' ? 'full-bleed' : ''}`}>
          {nav === 'city' ? renderPage() : <div className="workspace-inner">{renderPage()}</div>}
        </div>

        <footer className="workspace-footer">
          <span>自习时检查前台应用、标题和网站域名 · 仅本机处理，不截图、不联网</span>
          <span>·</span>
          <span>macOS Universal Edition (Tauri + Three.js + Blender PBR)</span>
        </footer>
      </main>

      {/* Live Distraction / Praise Nudge Card */}
      {activeNudge && (
        <div className="nudge-toast" role="status">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <strong style={{ color: '#8b5b21', fontSize: 13.5 }}>
              桑多涅 · {activeNudge.kind === 'study' ? '回到工位' : '工坊提醒'}
            </strong>
            <button
              onClick={dismissNudge}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#8a7a64', padding: 2 }}
              aria-label="关闭提醒"
            >
              <X size={15} />
            </button>
          </div>
          <div style={{ fontSize: 14.5, color: '#2b221a', lineHeight: 1.5, marginBottom: 8 }}>
            「{activeNudge.line}」
          </div>
          <div className="hint-text" style={{ fontSize: 12, marginBottom: 10 }}>
            当前识别：{activeNudge.appName}（{activeNudge.detail}）
          </div>
          {activeNudge.kind !== 'study' && (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                className="btn"
                style={{ minHeight: 28, fontSize: 12, padding: '2px 10px' }}
                onClick={() => allowCurrentPage(activeNudge.sample)}
              >
                {activeNudge.kind === 'chatcheck' || activeNudge.kind === 'chat' ? '工作沟通（放行 5 分）' : '报备此页'}
              </button>
              <button
                className="btn btn-link"
                style={{ minHeight: 28, fontSize: 12 }}
                onClick={() => flagCurrentPage(activeNudge.sample)}
              >
                标为分心
              </button>
            </div>
          )}
        </div>
      )}

      {/* First-Launch Interactive Manual */}
      <ManualModal />
    </div>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <Shell />
  </AppProvider>
);

export default App;
